<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { adminGetRisks, adminHandleRisk } from '@/api/admin'
import type { AdminRisk } from '@/api/admin'
import { useAdminStore } from '@/stores/admin'

const adminStore = useAdminStore()

const list = ref<AdminRisk[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ status: '', ruleCode: '', page: 1, pageSize: 10 })

async function load() {
  loading.value = true
  try {
    const res = await adminGetRisks({
      status: query.status || undefined,
      ruleCode: query.ruleCode || undefined,
      page: query.page,
      pageSize: query.pageSize,
    })
    list.value = res.list
    total.value = res.total
  } catch (e: any) {
    ElMessage.error(e.message || '加载风控记录失败')
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.page = 1
  load()
}

function onReset() {
  query.status = ''
  query.ruleCode = ''
  query.page = 1
  load()
}

function levelTag(level: string): string {
  if (level === 'high') return 'danger'
  if (level === 'medium') return 'warning'
  return 'info'
}

function statusTag(status: string): string {
  if (status === 'block') return 'danger'
  if (status === 'pass') return 'success'
  return 'warning'
}

function statusText(status: string): string {
  if (status === 'block') return '已拦截'
  if (status === 'pass') return '已放行'
  return '待处理'
}

function detailSummary(detail: string): string {
  return detail.length > 60 ? `${detail.slice(0, 60)}...` : detail
}

async function onHandle(row: AdminRisk, result: 'pass' | 'block') {
  try {
    await adminHandleRisk(row.id, { result })
    adminStore.trackFeature('risk_handle')
    ElMessage.success(result === 'pass' ? '已放行' : '已拦截')
    load()
  } catch (e: any) {
    ElMessage.error(e.message || '处理失败')
  }
}

onMounted(load)
</script>

<template>
  <el-card>
    <div class="toolbar">
      <el-select v-model="query.status" placeholder="状态" clearable style="width: 140px">
        <el-option label="待处理" value="pending" />
        <el-option label="已放行" value="pass" />
        <el-option label="已拦截" value="block" />
      </el-select>
      <el-input v-model="query.ruleCode" placeholder="规则编码" clearable style="width: 180px" @keyup.enter="onSearch" />
      <el-button type="primary" @click="onSearch">查询</el-button>
      <el-button @click="onReset">重置</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border>
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="ruleCode" label="规则" width="130" />
      <el-table-column label="级别" width="80">
        <template #default="{ row }">
          <el-tag :type="levelTag(row.riskLevel)">{{ row.riskLevel }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="scene" label="场景" width="110" />
      <el-table-column label="用户/设备" width="140" show-overflow-tooltip>
        <template #default="{ row }">{{ row.userId ?? row.anonymousId }}</template>
      </el-table-column>
      <el-table-column label="详情" min-width="180" show-overflow-tooltip>
        <template #default="{ row }">
          <el-tooltip :content="row.detail" placement="top" :disabled="row.detail.length <= 60">
            <span>{{ detailSummary(row.detail) }}</span>
          </el-tooltip>
        </template>
      </el-table-column>
      <el-table-column label="状态" width="90">
        <template #default="{ row }">
          <el-tag :type="statusTag(row.status)">{{ statusText(row.status) }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column prop="createdAt" label="发生时间" width="170" />
      <el-table-column label="处理时间" width="170">
        <template #default="{ row }">{{ row.handledAt ?? '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="140" fixed="right">
        <template #default="{ row }">
          <template v-if="row.status === 'pending'">
            <el-button link type="success" @click="onHandle(row, 'pass')">放行</el-button>
            <el-button link type="danger" @click="onHandle(row, 'block')">拦截</el-button>
          </template>
          <span v-else>-</span>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无风控记录" />
      </template>
    </el-table>

    <el-pagination
      v-model:current-page="query.page"
      v-model:page-size="query.pageSize"
      class="pager"
      layout="total, prev, pager, next"
      :total="total"
      @current-change="load"
    />
  </el-card>
</template>

<style scoped>
.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
  flex-wrap: wrap;
}
.pager {
  margin-top: 12px;
  justify-content: flex-end;
}
</style>
