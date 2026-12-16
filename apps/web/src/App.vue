<script setup lang="ts">
import { onMounted } from 'vue'
import { useExperimentStore } from '@/stores/experiment'

const expStore = useExperimentStore()
// 启动实验拉取，不阻塞渲染
onMounted(() => {
  void expStore.init()
})
</script>

<template>
  <router-view />
</template>
