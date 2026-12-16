<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getLanding } from '@/api'
import type { LandingConfig } from '@/api/types'
import { ElMessage } from 'element-plus'

const route = useRoute()
const router = useRouter()

const slug = computed(() => String(route.params.slug))
const config = ref<LandingConfig | null>(null)
const loading = ref(true)

onMounted(async () => {
  try {
    config.value = await getLanding(slug.value)
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

function onCta() {
  if (!config.value) return
  const t = config.value.targetType
  const id = config.value.targetId
  if (t === 'activity') router.push(`/activity/${id}`)
  else if (t === 'product') router.push(`/product/${id}`)
  else if (t === 'content') router.push(`/content/${id}`)
  else router.push('/')
}
</script>

<template>
  <div v-loading="loading" class="landing">
    <template v-if="config">
      <div class="hero card">
        <h1 class="landing-title">{{ config.title }}</h1>
        <p v-if="config.subtitle" class="subtitle muted">{{ config.subtitle }}</p>
        <el-button type="primary" size="large" round @click="onCta">{{ config.ctaText }}</el-button>
      </div>
    </template>
  </div>
</template>

<style scoped>
.landing {
  padding: 40px 16px;
}
.hero {
  max-width: 640px;
  margin: 0 auto;
  text-align: center;
  padding: 48px 32px;
}
.landing-title {
  font-size: 28px;
  margin: 0 0 8px;
}
.subtitle {
  margin-bottom: 24px;
}
</style>
