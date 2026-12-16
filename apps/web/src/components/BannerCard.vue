<script setup lang="ts">
import { useRouter } from 'vue-router'
import type { Banner } from '@/api/types'

const props = defineProps<{ banner: Banner; position: number }>()

const router = useRouter()

function jump() {
  const t = props.banner.targetType
  const id = props.banner.targetId
  if (t === 'product') router.push(`/product/${id}`)
  else if (t === 'content') router.push(`/content/${id}`)
  else if (t === 'activity') router.push(`/activity/${id}`)
  else if (t === 'landing') router.push(`/landing/${id}`)
  else router.push('/')
}
</script>

<template>
  <div class="banner-card" @click="jump">
    <img :src="banner.image" :alt="banner.title" class="cover-box" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
    <div class="banner-title">{{ banner.title }}</div>
  </div>
</template>

<style scoped>
.banner-card {
  position: relative;
  border-radius: 10px;
  overflow: hidden;
  cursor: pointer;
  flex: 1;
  min-width: 0;
  background: #eef0f3;
}
.banner-card img {
  width: 100%;
  height: 110px;
  object-fit: cover;
}
.banner-title {
  position: absolute;
  left: 10px;
  bottom: 8px;
  color: #fff;
  font-size: 13px;
  text-shadow: 0 1px 3px rgba(0, 0, 0, 0.6);
}
</style>
