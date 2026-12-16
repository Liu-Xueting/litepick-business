<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { ElMessage } from 'element-plus'

const STEPS = [
  { step: 'browse_product', label: '浏览一个商品', desc: '去首页或搜索看看商品' },
  { step: 'collect_content', label: '收藏一篇内容', desc: '内容详情页点击收藏' },
  { step: 'add_to_cart', label: '加购一件商品', desc: '商品详情页加入购物车' },
]

const doneSteps = ref<string[]>([])
const guideCompleteDone = ref(false)

function loadState() {
  try {
    const raw = localStorage.getItem('lp_guide_state')
    if (raw) {
      const parsed = JSON.parse(raw) as { doneSteps?: string[]; complete?: boolean }
      doneSteps.value = parsed.doneSteps ?? []
      guideCompleteDone.value = parsed.complete ?? false
    }
  } catch {
    // 忽略坏数据
  }
}

function saveState() {
  localStorage.setItem('lp_guide_state', JSON.stringify({ doneSteps: doneSteps.value, complete: guideCompleteDone.value }))
}

onMounted(() => {
  loadState()
})

const progress = computed(() => `${doneSteps.value.length}/${STEPS.length}`)

function completeStep(index: number) {
  const s = STEPS[index]
  if (doneSteps.value.includes(s.step)) return
  doneSteps.value.push(s.step)
  if (doneSteps.value.length === STEPS.length && !guideCompleteDone.value) {
    guideCompleteDone.value = true
    ElMessage.success('新手引导全部完成 🎉')
  }
  saveState()
}
</script>

<template>
  <div class="guide page-container">
    <h2 class="page-title">新手引导</h2>
    <div class="muted">完成进度：{{ progress }}</div>

    <div v-for="(s, i) in STEPS" :key="s.step" class="card step-card">
      <div class="step-info">
        <div class="step-index">步骤 {{ i + 1 }}</div>
        <div class="step-label">{{ s.label }}</div>
        <div class="muted">{{ s.desc }}</div>
      </div>
      <el-button
        :type="doneSteps.includes(s.step) ? 'success' : 'primary'"
        :disabled="doneSteps.includes(s.step)"
        @click="completeStep(i)"
      >
        {{ doneSteps.includes(s.step) ? '已完成 ✓' : '标记完成' }}
      </el-button>
    </div>
  </div>
</template>

<style scoped>
.step-card {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
}
.step-index {
  font-size: 12px;
  color: #409eff;
}
.step-label {
  font-weight: 600;
  margin: 2px 0;
}
</style>
