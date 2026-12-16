<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { ProductCard } from '@/api/types'

const props = withDefaults(
  defineProps<{
    product: ProductCard
    position: number
    pageId?: string
    recStrategy?: string
  }>(),
  { pageId: 'home', recStrategy: '' }
)

const router = useRouter()

function onClick() {
  router.push(`/product/${props.product.id}`)
}
</script>

<template>
  <div class="product-card" @click="onClick">
    <img :src="product.cover" :alt="product.title" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
    <div class="title">{{ product.title }}</div>
    <div class="row">
      <span class="price">￥{{ product.price }}</span>
      <span v-if="product.originalPrice" class="muted line-through">￥{{ product.originalPrice }}</span>
    </div>
    <div v-if="product.categoryName" class="muted">{{ product.categoryName }}</div>
  </div>
</template>

<style scoped>
.product-card {
  background: #fff;
  border-radius: 10px;
  padding: 10px;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.product-card .cover {
  width: 100%;
  height: 150px;
  object-fit: cover;
  border-radius: 8px;
}
.title {
  margin-top: 8px;
  font-size: 14px;
  line-height: 1.4;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
.row {
  display: flex;
  gap: 8px;
  align-items: baseline;
  margin-top: 4px;
}
.line-through {
  text-decoration: line-through;
}
</style>
