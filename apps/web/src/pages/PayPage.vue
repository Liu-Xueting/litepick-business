<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getOrder, payOrder } from '@/api'
import type { OrderDetail } from '@/api/types'
import { ElMessage } from 'element-plus'
import posthog from 'posthog-js'
import { getClientId } from '@/utils/clientId'

const route = useRoute()
const router = useRouter()

const orderId = computed(() => Number(route.params.orderId as string))
const order = ref<OrderDetail | null>(null)
const loading = ref(true)
const result = ref<'success' | 'paid' | 'failed' | 'cancelled' | null>(null)

onMounted(async () => {
  try {
    order.value = await getOrder(orderId.value)
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

const canPay = computed(() => order.value?.status === 'pending_pay' && !result.value)

async function onPay(simulate: 'success' | 'fail' | 'cancel') {
  try {
    const res = await payOrder(orderId.value, {
      channel: 'wechat',
      simulate,
      anonymousId: getClientId(),
    })
    result.value = res.status
    const payProps = {
      order_id: orderId.value,
      pay_amount: order.value?.payAmount,
      channel: 'wechat',
    }
    if (res.status === 'paid') {
      posthog.capture('payment_completed', payProps)
      ElMessage.success('支付成功')
      if (order.value) order.value.status = 'paid'
    } else if (res.status === 'failed') {
      posthog.capture('payment_failed', { ...payProps, reason: res.reason })
      posthog.logger.warn('payment failed', { order_id: payProps.order_id, channel: payProps.channel })
      ElMessage.error(`支付失败${res.reason ? `：${res.reason}` : ''}，可重试`)
    } else {
      posthog.capture('payment_cancelled', payProps)
      ElMessage.info('已取消支付')
      router.push('/orders')
    }
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}
</script>

<template>
  <div v-loading="loading" class="pay page-container">
    <template v-if="order">
      <div class="card pay-card">
        <h2 class="page-title">模拟支付</h2>
        <div class="order-no muted">订单号：{{ order.orderNo }}</div>
        <div class="amount price price-lg">￥{{ order.payAmount.toFixed(2) }}</div>

        <div v-if="order.status !== 'pending_pay'" class="status">
          <el-alert :title="`订单状态：${order.status}，无需支付`" type="info" show-icon :closable="false" />
        </div>

        <template v-else>
          <div class="pay-channel muted">支付方式：微信支付（模拟）</div>
          <div class="buttons">
            <el-button type="success" size="large" :disabled="!canPay" @click="onPay('success')">模拟支付成功</el-button>
            <el-button type="danger" size="large" :disabled="!canPay" @click="onPay('fail')">支付失败</el-button>
            <el-button size="large" :disabled="!canPay" @click="onPay('cancel')">取消支付</el-button>
          </div>
          <el-alert
            v-if="result === 'failed'"
            title="支付失败，可重试"
            type="error"
            show-icon
            :closable="false"
            class="mt"
          />
        </template>

        <div class="actions">
          <el-button v-if="order.status === 'paid' || result === 'paid'" type="primary" @click="router.push(`/orders/${orderId}`)">
            查看订单
          </el-button>
          <el-button v-if="order.status === 'pending_pay'" @click="router.push('/orders')">返回订单列表</el-button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.pay-card {
  max-width: 480px;
  margin: 40px auto;
  text-align: center;
  padding: 32px 24px;
}
.amount {
  font-size: 36px;
  margin: 16px 0;
}
.buttons {
  display: flex;
  justify-content: center;
  gap: 10px;
  margin: 16px 0;
  flex-wrap: wrap;
}
.actions {
  margin-top: 12px;
}
.mt {
  margin-top: 10px;
}
</style>
