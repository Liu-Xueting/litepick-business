<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getCart, getUserCoupons, getAddresses, createOrder } from '@/api'
import type { CartItem, UserCoupon, Address } from '@/api/types'
import { ElMessage } from 'element-plus'
import posthog from 'posthog-js'
import { useExperimentStore } from '@/stores/experiment'
import { getClientId } from '@/utils/clientId'

const router = useRouter()
const expStore = useExperimentStore()

const selectedItems = ref<CartItem[]>([])
const coupons = ref<UserCoupon[]>([])
const addresses = ref<Address[]>([])
const selectedCoupon = ref<UserCoupon | null>(null)
const addressId = ref<number | undefined>(undefined)
const loading = ref(true)
const submitting = ref(false)

const itemCount = computed(() => selectedItems.value.reduce((s, i) => s + i.quantity, 0))
const totalAmount = computed(() => selectedItems.value.reduce((s, i) => s + i.price * i.quantity, 0))
const discount = computed(() => {
  if (!selectedCoupon.value) return 0
  const threshold = selectedCoupon.value.threshold
  return totalAmount.value >= threshold ? selectedCoupon.value.discountAmount : 0
})
const payable = computed(() => Math.max(totalAmount.value - discount.value, 0))

onMounted(async () => {
  try {
    const [cart, userCoupons, addressList] = await Promise.all([getCart(), getUserCoupons(), getAddresses()])
    selectedItems.value = cart.items.filter((i) => i.selected)
    coupons.value = userCoupons.filter((c) => c.status === 'unused')
    addresses.value = addressList
    const def = addressList.find((a) => a.isDefault) ?? addressList[0]
    if (def) addressId.value = def.id
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

function onCouponChange(coupon: UserCoupon | null) {
  selectedCoupon.value = coupon
}

async function onSubmit() {
  if (!selectedItems.value.length) {
    ElMessage.warning('没有选中的商品')
    return
  }
  if (!addressId.value) {
    ElMessage.warning('请选择收货地址')
    return
  }
  submitting.value = true
  try {
    const res = await createOrder({
      items: selectedItems.value.map((i) => ({ skuId: i.skuId, quantity: i.quantity })),
      couponId: selectedCoupon.value?.id,
      addressId: addressId.value,
      expVariants: { ...expStore.variants },
      anonymousId: getClientId(),
    })
    posthog.capture('order_submitted', {
      order_id: res.orderId,
      item_count: itemCount.value,
      total_amount: totalAmount.value,
      discount_amount: discount.value,
      payable_amount: payable.value,
      coupon_used: !!selectedCoupon.value,
    })
    ElMessage.success('下单成功')
    router.push(`/pay/${res.orderId}`)
  } catch (e: any) {
    posthog.capture('order_submit_failed', {
      error_code: e.code,
      risk_blocked: e.code === 'RISK_BLOCKED',
    })
    posthog.logger.error('order submit failed', { error_code: e.code, risk_blocked: e.code === 'RISK_BLOCKED' })
    if (e.code === 'RISK_BLOCKED') {
      ElMessage.error(e.message)
    } else {
      ElMessage.error(e.message)
    }
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <div v-loading="loading" class="checkout page-container">
    <h2 class="page-title">确认订单</h2>

    <el-empty v-if="!selectedItems.length && !loading" description="没有选中的商品">
      <el-button @click="router.push('/cart')">回购物车</el-button>
    </el-empty>

    <template v-else>
      <div class="card block">
        <h3 class="section-title">收货地址</h3>
        <el-select v-model="addressId" placeholder="选择收货地址" style="width: 100%">
          <el-option
            v-for="a in addresses"
            :key="a.id"
            :value="a.id"
            :label="`${a.receiver} ${a.phone} ${a.province}${a.city}${a.detail}`"
          />
        </el-select>
      </div>

      <div class="card block">
        <h3 class="section-title">商品清单</h3>
        <div v-for="item in selectedItems" :key="item.id" class="order-item">
          <img :src="item.cover" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
          <div class="flex1">
            <div>{{ item.title }}</div>
            <div class="muted">{{ item.skuName }} × {{ item.quantity }}</div>
          </div>
          <div class="price">￥{{ (item.price * item.quantity).toFixed(2) }}</div>
        </div>
      </div>

      <div class="card block">
        <h3 class="section-title">优惠券</h3>
        <el-select
          :model-value="selectedCoupon?.id"
          placeholder="选择优惠券"
          clearable
          style="width: 100%"
          @update:model-value="(val: number | '') => onCouponChange(coupons.find((c) => c.id === val) ?? null)"
        >
          <el-option
            v-for="c in coupons"
            :key="c.id"
            :value="c.id"
            :label="`${c.title}：满 ${c.threshold} 减 ${c.discountAmount}（有效期至 ${c.expiresAt}）`"
          />
        </el-select>
      </div>

      <div class="card summary">
        <div>商品合计：￥{{ totalAmount.toFixed(2) }}</div>
        <div v-if="discount">优惠：-￥{{ discount.toFixed(2) }}</div>
        <div class="total">
          应付：<span class="price price-lg">￥{{ payable.toFixed(2) }}</span>
        </div>
        <el-button type="primary" size="large" :loading="submitting" @click="onSubmit">提交订单</el-button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.block {
  margin-bottom: 12px;
}
.order-item {
  display: flex;
  gap: 10px;
  align-items: center;
  padding: 8px 0;
  border-bottom: 1px dashed #f0f0f0;
}
.cover {
  width: 56px;
  height: 56px;
  object-fit: cover;
  border-radius: 6px;
  background: #eef0f3;
}
.flex1 {
  flex: 1;
}
.summary {
  text-align: right;
}
.price-lg {
  font-size: 22px;
}
</style>
