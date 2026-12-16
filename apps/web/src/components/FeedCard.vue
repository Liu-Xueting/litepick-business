<script setup lang="ts">
import { computed } from 'vue'
import { useRouter } from 'vue-router'
import type { FeedItem } from '@/api/types'

const props = defineProps<{ item: FeedItem; position: number }>()

const router = useRouter()

const product = computed(() => props.item.product)
const content = computed(() => props.item.content)

function onClick() {
  if (props.item.type === 'product' && product.value) {
    router.push(`/product/${product.value.id}`)
  } else if (content.value) {
    router.push(`/content/${content.value.id}`)
  }
}
</script>

<template>
  <div class="feed-card" @click="onClick">
    <template v-if="item.type === 'product' && product">
      <img :src="product.cover" :alt="product.title" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
      <div class="title">{{ product.title }}</div>
      <div class="row">
        <span class="price">￥{{ product.price }}</span>
        <span class="badge">商品</span>
      </div>
    </template>
    <template v-else-if="content">
      <img v-if="content.cover" :src="content.cover" :alt="content.title" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
      <div class="title">{{ content.title }}</div>
      <div class="row">
        <span class="muted">{{ content.type === 'video' ? '视频' : '图文' }}</span>
        <span class="badge">内容</span>
      </div>
    </template>
  </div>
</template>

<style scoped>
.feed-card {
  background: #fff;
  border-radius: 10px;
  padding: 10px;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.feed-card .cover {
  width: 100%;
  height: 170px;
  object-fit: cover;
  border-radius: 8px;
  background: #eef0f3;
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
  align-items: center;
  margin-top: 4px;
}
.badge {
  font-size: 11px;
  color: #909399;
  background: #f2f3f5;
  border-radius: 4px;
  padding: 1px 6px;
}
</style>
