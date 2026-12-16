<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getOrder, confirmReceipt, refundOrder } from '@/api'
import type { OrderDetail } from '@/api/types'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getClientId } from '@/utils/clientId'

const route = useRoute()
const router = useRouter()

const orderId = computed(() => Number(route.params.id as string))
const order = ref<OrderDetail | null>(null)
const loading = ref(true)

const STATUS_TEXT: Record<string, string> = {
  pending_pay: '待支付',
  paid: '已支付',
  shipped: '已发货',
  completed: '已完成',
  cancelled: '已取消',
  refunding: '退款中',
  refunded: '已退款',
}

const canConfirm = computed(() => ['paid', 'shipped'].includes(order.value?.status ?? ''))
const canRefund = computed(() => ['paid', 'shipped', 'completed'].includes(order.value?.status ?? ''))

onMounted(async () => {
  try {
    order.value = await getOrder(orderId.value)
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

async function onConfirm() {
  if (!order.value) return
  try {
    await confirmReceipt(orderId.value, getClientId())
    ElMessage.success('已确认收货')
    order.value = await getOrder(orderId.value)
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onRefund() {
  if (!order.value) return
  let reason = ''
  try {
    const res = await ElMessageBox.prompt('请输入退款原因', '申请退款', { inputValue: '不想要了' })
    reason = String(res.value || '不想要了').trim() || '不想要了'
  } catch {
    return
  }
  try {
    await refundOrder(orderId.value, { reason })
    ElMessage.success('退款已提交')
    order.value = await getOrder(orderId.value)
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}
</script>

<template>
  <div v-loading="loading" class="order-detail page-container">
    <template v-if="order">
      <div class="card">
        <div class="head">
          <h2 class="page-title">订单详情</h2>
          <el-tag>{{ STATUS_TEXT[order.status] ?? order.status }}</el-tag>
        </div>
        <div class="muted">订单号：{{ order.orderNo }}</div>
        <div class="muted">下单时间：{{ order.createdAt }}</div>
        <div v-if="order.paidAt" class="muted">支付时间：{{ order.paidAt }}</div>

        <div v-for="(item, i) in order.items" :key="i" class="item">
          <img :src="item.cover" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
          <div class="flex1">
            <div>{{ item.title }}</div>
            <div class="muted">{{ item.skuName }} × {{ item.quantity }}</div>
          </div>
          <div class="price">￥{{ (item.price * item.quantity).toFixed(2) }}</div>
        </div>

        <div class="amounts">
          <div class="muted">商品合计：￥{{ order.totalAmount.toFixed(2) }}</div>
          <div v-if="order.discountAmount" class="muted">优惠：-￥{{ order.discountAmount.toFixed(2) }}</div>
          <div>实付：<span class="price">￥{{ order.payAmount.toFixed(2) }}</span></div>
        </div>

        <div v-if="order.addressSnapshot" class="muted">
          收货信息：{{ (order.addressSnapshot as Record<string, unknown>).receiver }}
          {{ (order.addressSnapshot as Record<string, unknown>).phone }}
        </div>

        <div class="actions">
          <el-button v-if="order.status === 'pending_pay'" type="primary" @click="router.push(`/pay/${orderId}`)">去支付</el-button>
          <el-button v-if="canConfirm" type="primary" @click="onConfirm">确认收货</el-button>
          <el-button v-if="canRefund" @click="onRefund">申请退款</el-button>
          <el-button @click="router.push('/orders')">返回列表</el-button>
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px dashed #f0f0f0;
}
.cover {
  width: 56px;
  height: 56px;
  border-radius: 6px;
  object-fit: cover;
  background: #eef0f3;
}
.flex1 {
  flex: 1;
}
.amounts {
  margin-top: 12px;
  text-align: right;
}
.actions {
  margin-top: 16px;
  display: flex;
  gap: 8px;
}
</style>
