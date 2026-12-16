<script setup lang="ts">
import { ref, reactive, onMounted } from 'vue'
import { ElMessage } from 'element-plus'
import { adminGetProducts, adminCreateProduct, adminUpdateProduct } from '@/api/admin'
import type { AdminProduct, ProductPayload } from '@/api/admin'
import { getCategories } from '@/api'
import type { Category } from '@/api/types'
import { useAdminStore } from '@/stores/admin'

interface SkuRow {
  id?: number
  name: string
  price: number
  stock: number
}

const adminStore = useAdminStore()

const list = ref<AdminProduct[]>([])
const total = ref(0)
const loading = ref(false)
const categories = ref<Category[]>([])

const query = reactive({ keyword: '', status: '', page: 1, pageSize: 10 })

const dialogVisible = ref(false)
const editing = ref<AdminProduct | null>(null)
const saving = ref(false)
const form = reactive({
  title: '',
  categoryId: undefined as number | undefined,
  price: 0,
  originalPrice: undefined as number | undefined,
  detail: '',
  status: 'on',
  skus: [] as SkuRow[],
})

async function load() {
  loading.value = true
  try {
    const res = await adminGetProducts({
      keyword: query.keyword || undefined,
      status: query.status || undefined,
      page: query.page,
      pageSize: query.pageSize,
    })
    list.value = res.list
    total.value = res.total
  } catch (e: any) {
    ElMessage.error(e.message || '加载商品失败')
  } finally {
    loading.value = false
  }
}

function onSearch() {
  query.page = 1
  load()
}

function onReset() {
  query.keyword = ''
  query.status = ''
  query.page = 1
  load()
}

function openCreate() {
  editing.value = null
  Object.assign(form, { title: '', categoryId: undefined, price: 0, originalPrice: undefined, detail: '', status: 'on', skus: [{ name: '标准款', price: 0, stock: 100 }] })
  dialogVisible.value = true
}

function openEdit(row: AdminProduct) {
  editing.value = row
  Object.assign(form, {
    title: row.title,
    categoryId: row.categoryId,
    price: row.price,
    originalPrice: row.originalPrice ?? undefined,
    detail: row.detail,
    status: row.status,
    skus: row.skus.map((s) => ({ id: s.id, name: s.name, price: s.price, stock: s.stock })),
  })
  dialogVisible.value = true
}

function addSku() {
  form.skus.push({ name: '', price: 0, stock: 0 })
}

function removeSku(i: number) {
  form.skus.splice(i, 1)
}

async function onSave() {
  if (!form.title || form.categoryId === undefined) {
    ElMessage.warning('请填写标题并选择分类')
    return
  }
  const payload: ProductPayload = {
    title: form.title,
    categoryId: form.categoryId,
    price: form.price,
    originalPrice: form.originalPrice,
    detail: form.detail,
    status: form.status,
    skus: form.skus.filter((s) => s.name).map((s) => ({ ...(s.id ? { id: s.id } : {}), name: s.name, price: s.price, stock: s.stock })),
  }
  saving.value = true
  try {
    if (editing.value) {
      await adminUpdateProduct(editing.value.id, payload)
      adminStore.trackFeature('product_edit')
      ElMessage.success('已保存')
    } else {
      await adminCreateProduct(payload)
      adminStore.trackFeature('product_create')
      ElMessage.success('商品已创建')
      await adminStore.markGuideStep('create_product')
    }
    dialogVisible.value = false
    load()
  } catch (e: any) {
    ElMessage.error(e.message || '保存失败')
  } finally {
    saving.value = false
  }
}

async function toggleStatus(row: AdminProduct) {
  const next = row.status === 'on' ? 'off' : 'on'
  try {
    await adminUpdateProduct(row.id, { status: next })
    adminStore.trackFeature('product_edit')
    ElMessage.success(next === 'on' ? '已上架' : '已下架')
    load()
  } catch (e: any) {
    ElMessage.error(e.message || '操作失败')
  }
}

onMounted(async () => {
  load()
  try {
    categories.value = await getCategories()
  } catch {
    /* 分类加载失败不阻塞 */
  }
})
</script>

<template>
  <el-card>
    <div class="toolbar">
      <el-input v-model="query.keyword" placeholder="按标题搜索" clearable style="width: 220px" @keyup.enter="onSearch" />
      <el-select v-model="query.status" placeholder="状态" clearable style="width: 120px">
        <el-option label="上架" value="on" />
        <el-option label="下架" value="off" />
      </el-select>
      <el-button type="primary" @click="onSearch">查询</el-button>
      <el-button @click="onReset">重置</el-button>
      <el-button type="success" @click="openCreate">新建商品</el-button>
    </div>

    <el-table v-loading="loading" :data="list" border>
      <el-table-column prop="id" label="ID" width="60" />
      <el-table-column prop="title" label="标题" min-width="160" show-overflow-tooltip />
      <el-table-column prop="categoryName" label="分类" width="100" />
      <el-table-column prop="price" label="价格" width="90" />
      <el-table-column prop="stockTotal" label="库存" width="80" />
      <el-table-column prop="collectCount" label="收藏" width="80" />
      <el-table-column prop="shareCount" label="分享" width="80" />
      <el-table-column label="状态" width="80">
        <template #default="{ row }">
          <el-tag :type="row.status === 'on' ? 'success' : 'info'">{{ row.status === 'on' ? '上架' : '下架' }}</el-tag>
        </template>
      </el-table-column>
      <el-table-column label="操作" width="160" fixed="right">
        <template #default="{ row }">
          <el-button link type="primary" @click="openEdit(row)">编辑</el-button>
          <el-button link :type="row.status === 'on' ? 'warning' : 'success'" @click="toggleStatus(row)">
            {{ row.status === 'on' ? '下架' : '上架' }}
          </el-button>
        </template>
      </el-table-column>
      <template #empty>
        <el-empty description="暂无商品" />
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

    <el-dialog v-model="dialogVisible" :title="editing ? '编辑商品' : '新建商品'" width="560px">
      <el-form label-width="80px">
        <el-form-item label="标题">
          <el-input v-model="form.title" maxlength="128" />
        </el-form-item>
        <el-form-item label="分类">
          <el-select v-model="form.categoryId" placeholder="选择分类" style="width: 100%">
            <el-option v-for="c in categories" :key="c.id" :label="c.name" :value="c.id" />
          </el-select>
        </el-form-item>
        <el-form-item label="价格">
          <el-input-number v-model="form.price" :min="0" :precision="2" />
          <span class="gap-label">原价</span>
          <el-input-number v-model="form.originalPrice" :min="0" :precision="2" />
        </el-form-item>
        <el-form-item label="详情">
          <el-input v-model="form.detail" type="textarea" :rows="3" />
        </el-form-item>
        <el-form-item label="状态">
          <el-select v-model="form.status" style="width: 140px">
            <el-option label="上架" value="on" />
            <el-option label="下架" value="off" />
          </el-select>
        </el-form-item>
        <el-form-item label="SKU 列表">
          <div class="sku-list">
            <div v-for="(s, i) in form.skus" :key="i" class="sku-row">
              <el-input v-model="s.name" placeholder="规格名" style="width: 140px" />
              <el-input-number v-model="s.price" :min="0" :precision="2" placeholder="价格" />
              <el-input-number v-model="s.stock" :min="0" placeholder="库存" />
              <el-button link type="danger" @click="removeSku(i)">删除</el-button>
            </div>
            <el-button size="small" @click="addSku">添加 SKU</el-button>
          </div>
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
  flex-wrap: wrap;
}
.pager {
  margin-top: 12px;
  justify-content: flex-end;
}
.gap-label {
  margin: 0 8px;
  color: #909399;
}
.sku-list {
  width: 100%;
}
.sku-row {
  display: flex;
  gap: 8px;
  align-items: center;
  margin-bottom: 8px;
}
</style>
