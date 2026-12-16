<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { adminGetCampaigns, adminCreateCampaign, adminUpdateCampaign } from '@/api/admin'
import type { AdminCampaign } from '@/api/admin'
import { useAdminStore } from '@/stores/admin'

const adminStore = useAdminStore()

const list = ref<AdminCampaign[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, pageSize: 10 })

const dialogVisible = ref(false)
const editing = ref<AdminCampaign | null>(null)
const saving = ref(false)
const form = reactive({
  name: '',
  utmSource: '',
  utmMedium: '',
  utmCampaign: '',
  cost: 0,
  landingId: undefined as number | undefined,
})

async function load() {
  loading.value = true
  try {
    const res = await adminGetCampaigns({ page: query.page, pageSize: query.pageSize })
    list.value = res.list
    total.value = res.total
  } catch (e: any) {
    ElMessage.error(e.message || '加载渠道失败')
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = null
  Object.assign(form, { name: '', utmSource: '', utmMedium: '', utmCampaign: '', cost: 0, landingId: undefined })
  dialogVisible.value = true
}

function openEdit(row: AdminCampaign) {
  editing.value = row
  Object.assign(form, {
    name: row.name,
    utmSource: row.utmSource,
    utmMedium: row.utmMedium,
    utmCampaign: row.utmCampaign,
    cost: row.cost,
    landingId: row.landingId ?? undefined,
  })
  dialogVisible.value = true
}

async function onSave() {
  if (!form.name || !form.utmSource) {
    ElMessage.warning('请填写名称与 utm_source')
    return
  }
  const payload = {
    name: form.name,
    utmSource: form.utmSource,
    utmMedium: form.utmMedium,
    utmCampaign: form.utmCampaign,
    cost: form.cost,
    landingId: form.landingId,
  }
  saving.value = true
  try {
    if (editing.value) {
      await adminUpdateCampaign(editing.value.id, payload)
      ElMessage.success('已保存')
    } else {
      await adminCreateCampaign(payload)
      ElMessage.success('渠道已创建')
    }
    adminStore.trackFeature('campaign_save')
    dialogVisible.value = false
    load()
  } catch (e: any) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

onMounted(load)
</script>

<template>
  <el-card>
    <div class="toolbar">
      <el-button type="success" @click="openCreate">新建渠道</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border>
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="name" label="名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="utmSource" label="utm_source" width="110" />
      <el-table-column prop="utmMedium" label="utm_medium" width="110" />
      <el-table-column prop="utmCampaign" label="utm_campaign" width="130" show-overflow-tooltip />
      <el-table-column prop="cost" label="成本" width="90" />
      <el-table-column label="落地页ID" width="90">
        <template #default="{ row }">{{ row.landingId ?? '-' }}</template>
      </el-table-column>
      <el-table-column label="操作" width="80" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无渠道" />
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑渠道' : '新建渠道'" width="480px">
      <el-form label-width="110px">
        <el-form-item label="名称">
          <el-input v-model="form.name" />
        </el-form-item>
        <el-form-item label="utm_source">
          <el-input v-model="form.utmSource" />
        </el-form-item>
        <el-form-item label="utm_medium">
          <el-input v-model="form.utmMedium" />
        </el-form-item>
        <el-form-item label="utm_campaign">
          <el-input v-model="form.utmCampaign" />
        </el-form-item>
        <el-form-item label="成本">
          <el-input-number v-model="form.cost" :min="0" :precision="2" />
        </el-form-item>
        <el-form-item label="落地页 ID">
          <el-input-number v-model="form.landingId" :min="1" placeholder="可空" />
        </el-form-item>
      </el-form>
      <template #footer>
        <el-button @click="dialogVisible = false">取消</el-button>
        <el-button type="primary" :loading="saving" @click="onSave">保存</el-button>
      </template>
    </el-dialog>
  </el-card>
</template>

<style scoped>
.toolbar {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.pager {
  margin-top: 12px;
  justify-content: flex-end;
}
</style>
