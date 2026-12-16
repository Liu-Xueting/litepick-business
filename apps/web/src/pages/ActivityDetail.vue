<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { getActivity, claimCoupon } from '@/api'
import type { Activity, Coupon } from '@/api/types'
import { ElMessage } from 'element-plus'
import { getClientId } from '@/utils/clientId'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const userStore = useUserStore()

const activityId = computed(() => Number(route.params.id as string))
const activity = ref<Activity | null>(null)
const coupons = ref<Coupon[]>([])
const loading = ref(true)

onMounted(async () => {
  try {
    const res = await getActivity(activityId.value)
    activity.value = res.activity
    coupons.value = res.coupons
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

async function onClaim(coupon: Coupon) {
  if (!userStore.token) {
    window.location.href = '/login?redirect=' + encodeURIComponent(`/activity/${activityId.value}`)
    return
  }
  try {
    await claimCoupon(coupon.id, getClientId())
    ElMessage.success('领取成功')
    const res = await getActivity(activityId.value)
    coupons.value = res.coupons
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onShare() {
  const link = location.href
  try {
    await navigator.clipboard.writeText(link)
    ElMessage.success('活动链接已复制')
  } catch {
    ElMessage.info(`分享链接：${link}`)
  }
}
</script>

<template>
  <div v-loading="loading" class="activity page-container">
    <template v-if="activity">
      <img v-if="activity.cover" :src="activity.cover" class="cover cover-box" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
      <h2 class="page-title">{{ activity.title }}</h2>
      <div class="muted">{{ activity.startAt }} ~ {{ activity.endAt }}</div>

      <h3 class="section-title">活动优惠券</h3>
      <div class="coupon-list">
        <div v-for="c in coupons" :key="c.id" class="card coupon-card">
          <div class="discount price">￥{{ c.discountAmount }}</div>
          <div class="info">
            <div class="title">{{ c.title }}</div>
            <div class="muted">满 {{ c.threshold }} 可用 · 剩余 {{ c.remaining }}/{{ c.totalStock }} · 每人限领 {{ c.perUserLimit }}</div>
          </div>
          <el-button type="primary" :disabled="c.claimed || !c.claimable" @click="onClaim(c)">
            {{ c.claimed ? '已领取' : '领取' }}
          </el-button>
        </div>
        <el-empty v-if="!coupons.length" description="暂无可领优惠券" :image-size="60" />
      </div>

      <div class="actions">
        <el-button @click="onShare">分享活动</el-button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.cover {
  width: 100%;
  height: 220px;
  object-fit: cover;
  border-radius: 10px;
}
.coupon-list {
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
  font-size: 24px;
  min-width: 90px;
  text-align: center;
}
.info {
  flex: 1;
}
.actions {
  margin-top: 16px;
}
</style>
