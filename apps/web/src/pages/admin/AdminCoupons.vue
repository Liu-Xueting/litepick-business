<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { adminGetCoupons, adminCreateCoupon, adminUpdateCoupon, adminGetActivities } from '@/api/admin'
import type { AdminCoupon, AdminActivity } from '@/api/admin'
import { useAdminStore } from '@/stores/admin'

const adminStore = useAdminStore()

const list = ref<AdminCoupon[]>([])
const total = ref(0)
const loading = ref(false)
const query = reactive({ page: 1, pageSize: 10 })

const activities = ref<AdminActivity[]>([])

const dialogVisible = ref(false)
const editing = ref<AdminCoupon | null>(null)
const saving = ref(false)
const form = reactive({
  title: '',
  activityId: undefined as number | undefined,
  discountAmount: 0,
  threshold: 0,
  totalStock: 0,
  perUserLimit: 1,
  startAt: '' as string | null,
  endAt: '' as string | null,
})

async function load() {
  loading.value = true
  try {
    const res = await adminGetCoupons({ page: query.page, pageSize: query.pageSize })
    list.value = res.list
    total.value = res.total
  } catch (e: any) {
    ElMessage.error(e.message || '加载优惠券失败')
  } finally {
    loading.value = false
  }
}

async function loadActivities() {
  try {
    const res = await adminGetActivities({ page: 1, pageSize: 100 })
    activities.value = res.list
  } catch {
    /* 活动加载失败不阻塞 */
  }
}

function openCreate() {
  editing.value = null
  Object.assign(form, { title: '', activityId: undefined, discountAmount: 5, threshold: 0, totalStock: 100, perUserLimit: 1, startAt: '', endAt: '' })
  dialogVisible.value = true
}

function openEdit(row: AdminCoupon) {
  editing.value = row
  Object.assign(form, {
    title: row.title,
    activityId: row.activityId ?? undefined,
    discountAmount: row.discountAmount,
    threshold: row.threshold,
    totalStock: row.totalStock,
    perUserLimit: row.perUserLimit,
    startAt: row.startAt ?? '',
    endAt: row.endAt ?? '',
  })
  dialogVisible.value = true
}

async function onSave() {
  if (!form.title || form.discountAmount <= 0) {
    ElMessage.warning('请填写名称且面额需大于 0')
    return
  }
  const payload = {
    title: form.title,
    activityId: form.activityId,
    discountAmount: form.discountAmount,
    threshold: form.threshold,
    totalStock: form.totalStock,
    perUserLimit: form.perUserLimit,
    startAt: form.startAt || null,
    endAt: form.endAt || null,
  }
  saving.value = true
  try {
    if (editing.value) {
      await adminUpdateCoupon(editing.value.id, payload)
      ElMessage.success('已保存')
    } else {
      await adminCreateCoupon(payload)
      adminStore.trackFeature('coupon_create')
      ElMessage.success('优惠券已创建')
    }
    dialogVisible.value = false
    load()
  } catch (e: any) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

onMounted(() => {
  load()
  loadActivities()
})
</script>

<template>
  <el-card>
    <div class="toolbar">
      <el-button type="success" @click="openCreate">新建优惠券</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border>
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="title" label="名称" min-width="140" show-overflow-tooltip />
      <el-table-column prop="activityTitle" label="所属活动" width="130" show-overflow-tooltip />
      <el-table-column prop="discountAmount" label="面额" width="70" />
      <el-table-column prop="threshold" label="门槛" width="70" />
      <el-table-column prop="totalStock" label="总库存" width="80" />
      <el-table-column prop="claimed" label="已领" width="70" />
      <el-table-column prop="perUserLimit" label="每人限领" width="90" />
      <el-table-column label="有效期" width="320">
        <template #default="{ row }">
          {{ row.startAt || '-' }} ~ {{ row.endAt || '-' }}
        </template>
      </el-table-column>
      <el-table-column label="操作" width="80" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无优惠券" />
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑优惠券' : '新建优惠券'" width="520px">
      <el-form label-width="90px">
        <el-form-item label="名称">
          <el-input v-model="form.title" />
        </el-form-item>
        <el-form-item label="所属活动">
          <el-select v-model="form.activityId" placeholder="不选则通用" clearable style="width: 100%">
            <el-option v-for="a in activities" :key="a.id" :label="a.title" :value="a.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="面额">
          <el-input-number v-model="form.discountAmount" :min="0.01" :precision="2" />
        </el-form-item>
        <el-form-item label="门槛">
          <el-input-number v-model="form.threshold" :min="0" :precision="2" />
        </el-form-item>
        <el-form-item label="总库存">
          <el-input-number v-model="form.totalStock" :min="0" />
        </el-form-item>
        <el-form-item label="每人限领">
          <el-input-number v-model="form.perUserLimit" :min="1" />
        </el-form-item>
        <el-form-item label="生效时间">
          <el-date-picker v-model="form.startAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="可选" />
        </el-form-item>
        <el-form-item label="失效时间">
          <el-date-picker v-model="form.endAt" type="datetime" value-format="YYYY-MM-DD HH:mm:ss" placeholder="可选" />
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
