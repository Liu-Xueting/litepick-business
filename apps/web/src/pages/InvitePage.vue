<script setup lang="ts">
import { computed } from 'vue'
import { useUserStore } from '@/stores/user'
import { ElMessage } from 'element-plus'
import posthog from 'posthog-js'

const userStore = useUserStore()

const inviteLink = computed(
  () => `${location.origin}/register?ref=${userStore.user?.inviteCode ?? ''}`
)

async function copyLink() {
  posthog.capture('invite_link_copied')
  try {
    await navigator.clipboard.writeText(inviteLink.value)
    ElMessage.success('邀请链接已复制')
  } catch {
    // 剪贴板 API 失败时用 execCommand 回退
    const input = document.createElement('input')
    input.value = inviteLink.value
    document.body.appendChild(input)
    input.select()
    document.execCommand('copy')
    document.body.removeChild(input)
    ElMessage.success('邀请链接已复制')
  }
}
</script>

<template>
  <div class="invite page-container">
    <div class="card invite-card">
      <h2 class="page-title">邀请有礼</h2>
      <p class="desc">把邀请链接发给好友，好友注册成功后你们都会获得新人优惠券。</p>
      <div class="code muted">我的邀请码：{{ userStore.user?.inviteCode }}</div>
      <div class="link card">{{ inviteLink }}</div>
      <el-button type="primary" size="large" @click="copyLink">复制邀请链接</el-button>
    </div>
  </div>
</template>

<style scoped>
.invite-card {
  max-width: 560px;
  margin: 24px auto;
}
.desc {
  line-height: 1.7;
}
.link {
  background: #f5f6f8;
  padding: 10px;
  margin: 12px 0 16px;
  word-break: break-all;
}
</style>
