<script setup lang="ts">
import { useUserStore } from '@/stores/user'

const userStore = useUserStore()
</script>

<template>
  <div class="layout">
    <header class="layout-header">
      <div class="layout-header-inner">
        <router-link to="/" class="brand">轻选 LitePick</router-link>
        <nav class="nav">
          <router-link to="/">首页</router-link>
          <router-link to="/search">搜索</router-link>
          <router-link to="/cart">购物车</router-link>
          <router-link to="/me">我的</router-link>
          <router-link to="/admin/products">运营后台</router-link>
        </nav>
        <div class="user-area">
          <template v-if="userStore.user">
            <span class="muted">{{ userStore.user.nickname }}</span>
            <el-button link size="small" @click="userStore.logout()">退出</el-button>
          </template>
          <template v-else>
            <router-link to="/login">登录</router-link>
            <router-link to="/register">注册</router-link>
          </template>
        </div>
      </div>
    </header>
    <main class="layout-main">
      <router-view />
    </main>
  </div>
</template>

<style scoped>
.layout-header {
  background: #fff;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
  position: sticky;
  top: 0;
  z-index: 10;
}
.layout-header-inner {
  max-width: 1100px;
  margin: 0 auto;
  padding: 0 16px;
  height: 52px;
  display: flex;
  align-items: center;
  gap: 24px;
}
.brand {
  font-weight: 700;
  font-size: 17px;
  color: #409eff;
}
.nav {
  display: flex;
  gap: 16px;
  flex: 1;
}
.nav a.router-link-active {
  color: #409eff;
}
.user-area {
  display: flex;
  gap: 10px;
  align-items: center;
  font-size: 13px;
}
.layout-main {
  max-width: 1100px;
  margin: 0 auto;
  padding: 16px;
}
@media (max-width: 640px) {
  .nav {
    gap: 10px;
    font-size: 13px;
  }
}
</style>
