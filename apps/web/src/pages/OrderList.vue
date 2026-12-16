<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getOrders, confirmReceipt, refundOrder } from '@/api'
import type { OrderListItem } from '@/api/types'
import { ElMessage, ElMessageBox } from 'element-plus'
import { getClientId } from '@/utils/clientId'

const router = useRouter()
const orders = ref<OrderListItem[]>([])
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

const canConfirm = (o: OrderListItem) => ['paid', 'shipped'].includes(o.status)
const canRefund = (o: OrderListItem) => ['paid', 'shipped', 'completed'].includes(o.status)

onMounted(async () => {
  try {
    orders.value = await getOrders()
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

async function onConfirm(orderId: number) {
  try {
    await confirmReceipt(orderId, getClientId())
    ElMessage.success('已确认收货')
    orders.value = await getOrders()
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onRefund(order: OrderListItem) {
  let reason = ''
  try {
    const res = await ElMessageBox.prompt('请输入退款原因', '申请退款', { inputValue: '不想要了' })
    reason = String(res.value || '不想要了').trim() || '不想要了'
  } catch {
    return
  }
  try {
    await refundOrder(order.id, { reason })
    ElMessage.success('退款已提交')
    orders.value = await getOrders()
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}
</script>

<template>
  <div v-loading="loading" class="orders page-container">
    <h2 class="page-title">我的订单</h2>
    <el-empty v-if="!orders.length && !loading" description="暂无订单">
      <el-button type="primary" @click="router.push('/')">去逛逛</el-button>
    </el-empty>

    <div v-for="o in orders" :key="o.id" class="card order-card" @click="router.push(`/orders/${o.id}`)">
      <div class="head">
        <span class="muted">{{ o.createdAt }}</span>
        <el-tag size="small">{{ STATUS_TEXT[o.status] ?? o.status }}</el-tag>
      </div>
      <div v-for="(item, i) in o.items" :key="i" class="item">
        <img :src="item.cover" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
        <div class="flex1">
          <div>{{ item.title }}</div>
          <div class="muted">{{ item.skuName }} × {{ item.quantity }}</div>
        </div>
        <div class="price">￥{{ (item.price * item.quantity).toFixed(2) }}</div>
      </div>
      <div class="foot">
        <span>共 {{ o.itemCount }} 件，实付：<span class="price">￥{{ o.payAmount.toFixed(2) }}</span></span>
        <span class="btns" @click.stop>
          <el-button v-if="canConfirm(o)" type="primary" size="small" @click="onConfirm(o.id)">确认收货</el-button>
          <el-button v-if="canRefund(o)" size="small" @click="onRefund(o)">申请退款</el-button>
        </span>
      </div>
    </div>
  </div>
</template>

<style scoped>
.order-card {
  margin-bottom: 12px;
  cursor: pointer;
}
.head {
  display: flex;
  justify-content: space-between;
  margin-bottom: 8px;
}
.item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 6px 0;
}
.cover {
  width: 48px;
  height: 48px;
  border-radius: 6px;
  object-fit: cover;
  background: #eef0f3;
}
.flex1 {
  flex: 1;
}
.foot {
  display: flex;
  justify-content: space-between;
  align-items: center;
  border-top: 1px dashed #f0f0f0;
  padding-top: 8px;
}
</style>
