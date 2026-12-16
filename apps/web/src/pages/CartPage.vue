<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getCart, updateCartItem, deleteCartItem } from '@/api'
import type { CartData } from '@/api/types'
import { ElMessage, ElMessageBox } from 'element-plus'
import posthog from 'posthog-js'

const router = useRouter()

const cart = ref<CartData | null>(null)
const loading = ref(true)

const selectedItems = computed(() => cart.value?.items.filter((i) => i.selected) ?? [])
const selectedCount = computed(() => selectedItems.value.reduce((s, i) => s + i.quantity, 0))
const selectedAmount = computed(() => selectedItems.value.reduce((s, i) => s + i.price * i.quantity, 0))

onMounted(async () => {
  try {
    cart.value = await getCart()
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

async function refresh() {
  cart.value = await getCart()
}

async function onQtyChange(itemId: number, _productId: number, _fromQty: number, toQty: number) {
  try {
    await updateCartItem(itemId, { quantity: toQty })
    await refresh()
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onSelect(itemId: number, _productId: number, selected: boolean) {
  try {
    await updateCartItem(itemId, { selected })
    await refresh()
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onDelete(item: { id: number; productId: number; quantity: number }) {
  try {
    await ElMessageBox.confirm('确定删除该商品吗？', '提示', { type: 'warning' })
  } catch {
    return
  }
  try {
    await deleteCartItem(item.id)
    posthog.capture('cart_item_removed', { product_id: item.productId, quantity: item.quantity })
    await refresh()
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

function onCheckout() {
  if (!selectedCount.value) {
    ElMessage.warning('请先勾选商品')
    return
  }
  posthog.capture('checkout_started', {
    item_count: selectedCount.value,
    cart_amount: selectedAmount.value,
  })
  router.push('/checkout')
}
</script>

<template>
  <div v-loading="loading" class="cart-page page-container">
    <h2 class="page-title">购物车</h2>
    <template v-if="cart">
      <el-empty v-if="!cart.items.length" description="购物车是空的，去逛逛吧">
        <el-button type="primary" @click="router.push('/')">去首页</el-button>
      </el-empty>

      <template v-else>
        <div v-for="item in cart.items" :key="item.id" class="card cart-item">
          <el-checkbox :model-value="item.selected" @change="(val: any) => onSelect(item.id, item.productId, !!val)" />
          <img :src="item.cover" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
          <div class="info">
            <div class="title">{{ item.title }}</div>
            <div class="muted">{{ item.skuName }}</div>
            <div class="price">￥{{ item.price }}</div>
          </div>
          <div class="ops">
            <el-input-number
              :model-value="item.quantity"
              :min="1"
              :max="item.stock"
              size="small"
              @change="(val: number | undefined) => onQtyChange(item.id, item.productId, item.quantity, val ?? item.quantity)"
            />
            <el-button link type="danger" size="small" @click="onDelete(item)">删除</el-button>
          </div>
        </div>

        <div class="checkout-bar card">
          <div>
            已选 {{ selectedCount }} 件，合计 <span class="price">￥{{ selectedAmount.toFixed(2) }}</span>
          </div>
          <el-button type="primary" size="large" @click="onCheckout">去结算</el-button>
        </div>
      </template>
    </template>
  </div>
</template>

<style scoped>
.cart-item {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-bottom: 10px;
}
.cover {
  width: 80px;
  height: 80px;
  object-fit: cover;
  border-radius: 8px;
  background: #eef0f3;
  flex-shrink: 0;
}
.info {
  flex: 1;
  min-width: 0;
}
.title {
  font-size: 14px;
  display: -webkit-box;
  -webkit-line-clamp: 1;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.ops {
  display: flex;
  flex-direction: column;
  gap: 6px;
  align-items: flex-end;
}
.checkout-bar {
  position: sticky;
  bottom: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-top: 12px;
}
</style>
