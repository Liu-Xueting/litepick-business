<script setup lang="ts">
import { ref, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useAdminStore } from '@/stores/admin'

const router = useRouter()
const adminStore = useAdminStore()

const guideVisible = ref(false)

const opMenus = [
  { path: '/admin/products', title: '商品管理' },
  { path: '/admin/activities', title: '活动管理' },
  { path: '/admin/coupons', title: '优惠券管理' },
  { path: '/admin/campaigns', title: '渠道投放' },
  { path: '/admin/experiments', title: '实验管理' },
  { path: '/admin/risks', title: '风控处理' },
]

const guideItems = [
  { key: 'create_product', label: '新建商品', done: () => adminStore.guideSteps.create_product },
  { key: 'create_activity', label: '新建活动', done: () => adminStore.guideSteps.create_activity },
  { key: 'view_dashboard', label: '查看数据看板', done: () => adminStore.guideSteps.view_dashboard },
]

onMounted(async () => {
  if (adminStore.token && !adminStore.user) {
    await adminStore.loadMe()
    if (!adminStore.user) {
      router.replace('/admin/login')
      return
    }
  }
  guideVisible.value = adminStore.startGuideIfNeeded()
})

watch(
  () => adminStore.allGuideDone,
  (done) => {
    if (done && guideVisible.value) {
      guideVisible.value = false
      ElMessage.success('新手引导已完成')
    }
  }
)

function goStep(path: string) {
  guideVisible.value = false
  router.push(path)
}

async function goDashboard() {
  guideVisible.value = false
  await adminStore.markGuideStep('view_dashboard')
  router.push('/admin/experiments')
}

function onLogout() {
  adminStore.logout()
  router.push('/admin/login')
}
</script>

<template>
  <el-container style="height: 100vh">
    <el-aside width="200px" class="aside">
      <div class="logo">🛠 轻选运营后台</div>
      <el-menu
        :default-active="$route.path"
        router
        background-color="#1f2d3d"
        text-color="#bfcbd9"
        active-text-color="#409eff"
        style="border-right: none"
      >
        <el-menu-item-group>
          <template #title><span class="group-title">运营管理</span></template>
          <el-menu-item v-for="m in opMenus" :key="m.path" :index="m.path">{{ m.title }}</el-menu-item>
        </el-menu-item-group>
      </el-menu>
    </el-aside>
    <el-container>
      <el-header class="header">
        <span class="title">轻选 LitePick · 运营后台</span>
        <div class="header-right">
          <span class="user">{{ adminStore.user?.nickname || adminStore.user?.username || '' }}</span>
          <el-button size="small" @click="guideVisible = true">新手引导</el-button>
          <el-button size="small" @click="onLogout">退出登录</el-button>
          <a class="back" href="/" target="_blank">返回商城 →</a>
        </div>
      </el-header>
      <el-main class="main">
        <router-view />
      </el-main>
    </el-container>

    <el-dialog v-model="guideVisible" title="新手引导" width="480px">
      <ul class="guide-list">
        <li v-for="item in guideItems" :key="item.key">
          <span>{{ item.label }}</span>
          <el-tag v-if="item.done()" type="success" size="small">已完成</el-tag>
          <el-tag v-else type="info" size="small">未完成</el-tag>
        </li>
      </ul>
      <div class="guide-tip">点击下方按钮跳转对应页面，创建成功后自动完成本步。</div>
      <template #footer>
        <el-button @click="guideVisible = false">稍后再说</el-button>
        <el-button @click="goStep('/admin/products')">去新建商品</el-button>
        <el-button @click="goStep('/admin/activities')">去新建活动</el-button>
        <el-button type="primary" @click="goDashboard">查看数据看板</el-button>
      </template>
    </el-dialog>
  </el-container>
</template>

<style scoped>
.aside {
  background: #1f2d3d;
}
.logo {
  color: #fff;
  font-weight: 600;
  padding: 18px 16px;
  font-size: 15px;
}
.group-title {
  font-size: 12px;
  color: #8a97a8;
}
.header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  border-bottom: 1px solid #e4e7ed;
  background: #fff;
}
.title {
  font-size: 16px;
  font-weight: 600;
}
.header-right {
  display: flex;
  align-items: center;
  gap: 12px;
}
.user {
  font-size: 13px;
  color: #606266;
}
.back {
  font-size: 13px;
}
.main {
  background: #f5f7fa;
}
.guide-list {
  list-style: none;
  margin: 0;
  padding: 0;
}
.guide-list li {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px dashed #ebeef5;
}
.guide-tip {
  margin-top: 12px;
  font-size: 12px;
  color: #909399;
}
</style>
