<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { adminGetActivities, adminCreateActivity, adminUpdateActivity } from '@/api/admin'
import type { AdminActivity } from '@/api/admin'
import { useAdminStore } from '@/stores/admin'

const adminStore = useAdminStore()

const list = ref<AdminActivity[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, pageSize: 10 })

const dialogVisible = ref(false)
const editing = ref<AdminActivity | null>(null)
const saving = ref(false)
const form = reactive({
  title: '',
  type: 'coupon_center',
  description: '',
  startAt: '' as string | null,
  endAt: '' as string | null,
  status: 'on',
})

async function load() {
  loading.value = true
  try {
    const res = await adminGetActivities({ page: query.page, pageSize: query.pageSize })
    list.value = res.list
    total.value = res.total
  } catch (e: any) {
    ElMessage.error(e.message || '加载活动失败')
  } finally {
    loading.value = false
  }
}

function openCreate() {
  editing.value = null
  Object.assign(form, { title: '', type: 'coupon_center', description: '', startAt: '', endAt: '', status: 'on' })
  dialogVisible.value = true
}

function openEdit(row: AdminActivity) {
  editing.value = row
  Object.assign(form, {
    title: row.title,
    type: row.type,
    description: row.description,
    startAt: row.startAt ?? '',
    endAt: row.endAt ?? '',
    status: row.status,
  })
  dialogVisible.value = true
}

async function onSave() {
  if (!form.title) {
    ElMessage.warning('请填写活动标题')
    return
  }
  const payload = {
    title: form.title,
    type: form.type,
    description: form.description,
    startAt: form.startAt || null,
    endAt: form.endAt || null,
    status: form.status,
  }
  saving.value = true
  try {
    if (editing.value) {
      await adminUpdateActivity(editing.value.id, payload)
      ElMessage.success('已保存')
    } else {
      await adminCreateActivity(payload)
      adminStore.trackFeature('activity_create')
      ElMessage.success('活动已创建')
      await adminStore.markGuideStep('create_activity')
    }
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
      <el-button type="success" @click="openCreate">新建活动</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border>
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="title" label="标题" min-width="160" show-overflow-tooltip />
      <el-table-column prop="type" label="类型" width="130" />
      <el-table-column label="时间范围" width="320">
        <template #default="{ row }">
          {{ row.startAt || '-' }} ~ {{ row.endAt || '-' }}
        </template>
      </el-table-column>
      <el-table-column prop="couponCount" label="券数量" width="80" />
      <el-table-column label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status === 'on' ? 'success' : 'info'">{{ row.status === 'on' ? '启用' : '停用' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无活动" />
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑活动' : '新建活动'" width="520px">
      <el-form label-width="80px">
        <el-form-item label="标题">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item label="类型">
          <el-select v-model="form.type" style="width: 200px">
            <el-option label="领券中心" value="coupon_center" />
            <el-option label="秒杀" value="seckill" />
          </el-select>
        </el-form-item>
        <el-form-item label="简介">
          <el-input v-model="form.description" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="开始时间">
          <el-date-picker
            v-model="form.startAt"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="可选"
          />
        </el-form-item>
        <el-form-item label="结束时间">
          <el-date-picker
            v-model="form.endAt"
            type="datetime"
            value-format="YYYY-MM-DD HH:mm:ss"
            placeholder="可选"
          />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 140px">
            <el-option label="启用" value="on" />
            <el-option label="停用" value="off" />
          </el-select>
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
