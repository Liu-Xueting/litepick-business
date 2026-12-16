<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { adminGetExperiments, adminUpdateExperiment } from '@/api/admin'
import type { AdminExperiment } from '@/api/admin'
import { useAdminStore } from '@/stores/admin'

const adminStore = useAdminStore()

const list = ref<AdminExperiment[]>([])
const loading = ref(false)
const savingIds = ref<Set<number>>(new Set())

async function load() {
  loading.value = true
  try {
    list.value = await adminGetExperiments()
  } catch (e: any) {
    ElMessage.error(e.message || '加载实验失败')
  } finally {
    loading.value = false
  }
}

async function onSave(row: AdminExperiment) {
  const traffic = row.trafficPct ?? 0
  if (!Number.isInteger(traffic) || traffic < 0 || traffic > 100) {
    ElMessage.warning('流量比例需为 0~100 的整数')
    return
  }
  savingIds.value.add(row.id)
  try {
    const updated = await adminUpdateExperiment(row.id, { status: row.status, trafficPct: traffic })
    Object.assign(row, updated)
    adminStore.trackFeature('experiment_toggle')
    ElMessage.success('已保存')
  } catch (e: any) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    savingIds.value.delete(row.id)
  }
}

onMounted(load)
</script>

<template>
  <el-card>
    <el-alert
      type="info"
      :closable="false"
      show-icon
      title="分流按 device/anonymous_id 哈希缓存，修改流量或开关对新访客或清缓存后生效。"
      style="margin-bottom: 12px"
    />

    <el-table v-loading="loading" :data="list" border>
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="experimentKey" label="实验 Key" width="160" />
      <el-table-column prop="name" label="名称" min-width="150" />
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="row.status === 'on' ? 'success' : 'info'">{{ row.status === 'on' ? '运行中' : '已停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="trafficPct" label="流量比例" width="80" />
      <el-table-column prop="updatedAt" label="更新时间" width="170" />
      <el-table-column label="操作" width="260" fixed="right">
        <template #default="{ row }">
          <el-switch
            v-model="row.status"
            active-value="on"
            inactive-value="off"
            active-text="开"
            inactive-text="关"
            style="margin-right: 12px"
          />
          <el-input-number v-model="row.trafficPct" :min="0" :max="100" :step="5" size="small" style="margin-right: 8px" />
          <el-button link type="primary" :loading="savingIds.has(row.id)" @click="onSave(row)">保存</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无实验" />
      </template>
    </el-table>
  </el-card>
</template>

<style scoped>
</style>
