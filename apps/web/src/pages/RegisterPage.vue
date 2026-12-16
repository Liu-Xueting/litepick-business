<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { register, resolveInvite } from '@/api'
import { ElMessage } from 'element-plus'
import posthog from 'posthog-js'
import { useUserStore } from '@/stores/user'
import { useExperimentStore } from '@/stores/experiment'
import { getClientId } from '@/utils/clientId'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()
const expStore = useExperimentStore()

const phone = ref('')
const nickname = ref('')
const password = ref('')
const inviterCode = ref(String(route.query.ref ?? ''))
const inviterNickname = ref('')
const loading = ref(false)

// URL 带 ref：校验邀请码并预填邀请人昵称
void resolveInvite(inviterCode.value)
  .then((res) => {
    inviterNickname.value = res.inviterNickname
  })
  .catch(() => {
    // 无效邀请码忽略
  })

async function onSubmit() {
  if (!phone.value.trim() || !nickname.value.trim() || !password.value) {
    ElMessage.warning('请完整填写手机号、昵称和密码')
    return
  }
  loading.value = true
  try {
    const res = await register({
      phone: phone.value.trim(),
      nickname: nickname.value.trim(),
      password: password.value,
      anonymousId: getClientId(),
      inviterCode: inviterCode.value || undefined,
      expVariants: { ...expStore.variants },
    })
    userStore.setAuth(res.token, res.user)
    posthog.capture('user_signed_up', { has_invite_code: !!inviterCode.value })
    ElMessage.success('注册成功')
    router.push('/guide')
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="register page-container">
    <div class="card form-card">
      <h2 class="page-title">注册</h2>
      <el-alert
        v-if="inviterCode"
        :title="`好友邀请注册（邀请码 ${inviterCode}${inviterNickname ? `，邀请人 ${inviterNickname}` : ''}）`"
        type="success"
        show-icon
        :closable="false"
        class="mb"
      />
      <el-input v-model="phone" placeholder="手机号" size="large" class="field" />
      <el-input v-model="nickname" placeholder="昵称" size="large" class="field" />
      <el-input v-model="password" type="password" placeholder="密码" size="large" show-password class="field" @keyup.enter="onSubmit" />
      <el-button type="primary" size="large" :loading="loading" class="field" @click="onSubmit">注册</el-button>
      <div class="muted center">已有账号？<router-link to="/login">去登录</router-link></div>
    </div>
  </div>
</template>

<style scoped>
.form-card {
  max-width: 380px;
  margin: 48px auto;
  padding: 28px 24px;
}
.field {
  width: 100%;
  margin-bottom: 14px;
}
.mb {
  margin-bottom: 14px;
}
.center {
  text-align: center;
}
</style>
