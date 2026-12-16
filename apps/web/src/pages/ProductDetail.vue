<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getProduct, addCartItem, collectProduct, shareProduct } from '@/api'
import type { ProductDetail, Sku } from '@/api/types'
import { ElMessage } from 'element-plus'
import posthog from 'posthog-js'
import { useUserStore } from '@/stores/user'
import { useExperimentStore } from '@/stores/experiment'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const expStore = useExperimentStore()

const productId = computed(() => Number(route.params.id as string))
const product = ref<ProductDetail | null>(null)
const loading = ref(true)
const currentImageIndex = ref(0)
const selectedSku = ref<Sku | null>(null)
const quantity = ref(1)
const collected = ref(false)
const collectCount = ref(0)
const shareCount = ref(0)

// pdp_buy_cta 实验：B 显示"立即抢购"
const variant = computed(() => expStore.variantOf('pdp_buy_cta'))
const ctaText = computed(() => (variant.value === 'B' ? '立即抢购' : '加入购物车'))

onMounted(async () => {
  try {
    product.value = await getProduct(productId.value)
    collected.value = !!product.value.collected
    collectCount.value = product.value.collectCount ?? 0
    shareCount.value = product.value.shareCount ?? 0
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

function onSelectImage(i: number) {
  currentImageIndex.value = i
}

function onSelectSku(sku: Sku) {
  selectedSku.value = sku
}

async function onCollect() {
  if (!localStorage.getItem('lp_token')) {
    router.push({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  try {
    // 收藏状态与计数持久化到后端，运营/分析看板读取的是同一份真实数据
    const res = await collectProduct(productId.value)
    collected.value = res.collected
    collectCount.value = res.collectCount
    posthog.capture('product_collected', {
      product_id: productId.value,
      collected: res.collected,
    })
    ElMessage.success(res.collected ? '已收藏' : '已取消收藏')
  } catch (e: any) {
    if (e.status === 401) {
      router.push({ path: '/login', query: { redirect: route.fullPath } })
      return
    }
    ElMessage.error(e.message)
  }
}

async function onShare() {
  const link = `${location.origin}/product/${productId.value}`
  try {
    const res = await shareProduct(productId.value)
    shareCount.value = res.shareCount
    posthog.capture('product_shared', { product_id: productId.value })
  } catch {
    /* 分享计数失败不影响复制链接 */
  }
  try {
    await navigator.clipboard.writeText(link)
    ElMessage.success('商品链接已复制')
  } catch {
    ElMessage.info(`分享链接：${link}`)
  }
}

async function onAddToCart() {
  if (!selectedSku.value) {
    ElMessage.warning('请先选择规格')
    return
  }
  try {
    await addCartItem({ productId: productId.value, skuId: selectedSku.value.id, quantity: quantity.value, from: 'pdp' })
    posthog.capture('product_added_to_cart', {
      product_id: productId.value,
      sku_id: selectedSku.value.id,
      quantity: quantity.value,
      cta_variant: variant.value,
    })
    ElMessage.success('已加入购物车')
  } catch (e: any) {
    // 未登录（401）跳登录页
    if (e.status === 401) {
      router.push({ path: '/login', query: { redirect: route.fullPath } })
      return
    }
    ElMessage.error(e.message)
  }
}
</script>

<template>
  <div v-loading="loading" class="pdp page-container">
    <template v-if="product">
      <div class="pdp-layout">
        <div class="gallery">
          <img
            :src="product.images?.[currentImageIndex] || product.cover"
            :alt="product.title"
            class="main-image cover-box"
            @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')"
          />
          <div class="thumbs">
            <img
              v-for="(img, i) in product.images"
              :key="i"
              :src="img"
              :class="['thumb', { active: i === currentImageIndex }]"
              @click="onSelectImage(i)"
              @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')"
            />
          </div>
        </div>

        <div class="info card">
          <h1 class="page-title">{{ product.title }}</h1>
          <div class="row">
            <span class="price price-lg">￥{{ product.price }}</span>
            <span v-if="product.originalPrice" class="muted line-through">￥{{ product.originalPrice }}</span>
          </div>

          <div class="sku-section">
            <div class="muted">选择规格：</div>
            <div class="sku-list">
              <el-tag
                v-for="sku in product.skus"
                :key="sku.id"
                :type="selectedSku?.id === sku.id ? 'primary' : 'info'"
                effect="plain"
                class="sku-tag"
                @click="onSelectSku(sku)"
              >
                {{ sku.name }}（￥{{ sku.price }}，库存 {{ sku.stock }}）
              </el-tag>
            </div>
          </div>

          <div class="qty-section">
            <span class="muted">数量：</span>
            <el-input-number v-model="quantity" :min="1" :max="selectedSku?.stock ?? 99" />
          </div>

          <div class="actions">
            <el-button type="primary" size="large" @click="onAddToCart">{{ ctaText }}</el-button>
            <el-button size="large" @click="onCollect">{{ collected ? '已收藏' : '收藏' }}（{{ collectCount }}）</el-button>
            <el-button size="large" @click="onShare">分享（{{ shareCount }}）</el-button>
          </div>
        </div>
      </div>

      <div class="card detail-card">
        <h3 class="section-title">商品详情</h3>
        <div class="body">{{ product.detail }}</div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.pdp-layout {
  display: grid;
  grid-template-columns: 400px 1fr;
  gap: 16px;
  margin-bottom: 16px;
}
.main-image {
  width: 100%;
  height: 400px;
  object-fit: cover;
  border-radius: 10px;
}
.thumbs {
  display: flex;
  gap: 8px;
  margin-top: 8px;
}
.thumb {
  width: 60px;
  height: 60px;
  object-fit: cover;
  border-radius: 6px;
  cursor: pointer;
  border: 2px solid transparent;
  background: #eef0f3;
}
.thumb.active {
  border-color: #409eff;
}
.price-lg {
  font-size: 24px;
}
.line-through {
  text-decoration: line-through;
}
.sku-section,
.qty-section {
  margin-top: 14px;
}
.sku-list {
  display: flex;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}
.sku-tag {
  cursor: pointer;
}
.actions {
  margin-top: 18px;
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}
.detail-card {
  max-width: 100%;
}
.body {
  white-space: pre-wrap;
  line-height: 1.8;
}
@media (max-width: 720px) {
  .pdp-layout {
    grid-template-columns: 1fr;
  }
}
</style>
