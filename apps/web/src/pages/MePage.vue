<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const router = useRouter()
const userStore = useUserStore()

// 消息订阅开关（本地状态）
const subscribed = ref(false)

function onSubscribeChange(val: boolean) {
  if (val) ElMessage.success('已开启订阅，活动上新第一时间通知你')
  subscribed.value = val
}
</script>

<template>
  <div class="me page-container">
    <div class="card user-card">
      <div class="avatar">{{ userStore.user?.nickname?.slice(0, 1) ?? '?' }}</div>
      <div class="info">
        <div class="nickname">{{ userStore.user?.nickname }}</div>
        <div class="muted">邀请码：{{ userStore.user?.inviteCode }}</div>
      </div>
    </div>

    <div class="card entry">
      <div class="entry-item" @click="router.push('/invite')">
        <span>邀请有礼</span>
        <span class="muted">邀请好友注册得奖励 ›</span>
      </div>
      <div class="entry-item" @click="router.push('/guide')">
        <span>新手引导</span>
        <span class="muted">3 步上手轻选 ›</span>
      </div>
      <div class="entry-item" @click="router.push('/coupon-center')">
        <span>领券中心</span>
        <span class="muted">免费领券 ›</span>
      </div>
      <div class="entry-item" @click="router.push('/orders')">
        <span>我的订单</span>
        <span class="muted">全部订单 ›</span>
      </div>
      <div class="entry-item">
        <span>消息订阅</span>
        <el-switch :model-value="subscribed" @update:model-value="onSubscribeChange" />
      </div>
    </div>

    <div class="logout">
      <el-button type="danger" plain @click="userStore.logout()">退出登录</el-button>
    </div>
  </div>
</template>

<style scoped>
.user-card {
  display: flex;
  gap: 14px;
  align-items: center;
  margin-bottom: 12px;
}
.avatar {
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: #409eff;
  color: #fff;
  font-size: 22px;
  display: flex;
  align-items: center;
  justify-content: center;
}
.nickname {
  font-weight: 600;
}
.entry-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 0;
  border-bottom: 1px dashed #f0f0f0;
  cursor: pointer;
}
.entry-item:last-child {
  border-bottom: none;
}
.logout {
  margin-top: 16px;
  text-align: center;
}
</style>
