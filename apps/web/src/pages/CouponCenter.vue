<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { getCoupons, claimCoupon } from '@/api'
import type { Coupon } from '@/api/types'
import { ElMessage } from 'element-plus'
import { getClientId } from '@/utils/clientId'
import { useUserStore } from '@/stores/user'
import posthog from 'posthog-js'

const userStore = useUserStore()
const coupons = ref<Coupon[]>([])
const loading = ref(true)

onMounted(async () => {
  try {
    coupons.value = await getCoupons()
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

async function onClaim(coupon: Coupon) {
  if (!userStore.token) {
    window.location.href = '/login?redirect=' + encodeURIComponent('/coupon-center')
    return
  }
  try {
    await claimCoupon(coupon.id, getClientId())
    posthog.capture('coupon_claimed', {
      coupon_id: coupon.id,
      discount_amount: coupon.discountAmount,
      threshold: coupon.threshold,
    })
    ElMessage.success('领取成功')
    coupons.value = await getCoupons()
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}
</script>

<template>
  <div v-loading="loading" class="coupon-center page-container">
    <h2 class="page-title">领券中心</h2>
    <div class="grid">
      <div v-for="c in coupons" :key="c.id" class="card coupon-card">
        <div class="discount price">￥{{ c.discountAmount }}</div>
        <div class="info">
          <div class="title">{{ c.title }}</div>
          <div class="muted">满 {{ c.threshold }} 可用 · 剩余 {{ c.remaining }}/{{ c.totalStock }} · 每人限领 {{ c.perUserLimit }}</div>
        </div>
        <el-button type="primary" :disabled="c.claimed || !c.claimable" @click="onClaim(c)">
          {{ c.claimed ? '已领取' : '立即领取' }}
        </el-button>
      </div>
    </div>
    <el-empty v-if="!coupons.length && !loading" description="暂无可领优惠券" />
  </div>
</template>

<style scoped>
.grid {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.coupon-card {
  display: flex;
  align-items: center;
  gap: 16px;
}
.discount {
  font-size: 26px;
  min-width: 100px;
  text-align: center;
}
.info {
  flex: 1;
}
</style>
