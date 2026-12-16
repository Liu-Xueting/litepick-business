<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { login } from '@/api'
import { ElMessage } from 'element-plus'
import posthog from 'posthog-js'
import { useUserStore } from '@/stores/user'
import { getClientId } from '@/utils/clientId'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const phone = ref('')
const password = ref('')
const loading = ref(false)

async function onSubmit() {
  if (!phone.value.trim() || !password.value) {
    ElMessage.warning('请输入手机号和密码')
    return
  }
  loading.value = true
  try {
    const res = await login({
      phone: phone.value.trim(),
      password: password.value,
      anonymousId: getClientId(),
    })
    userStore.setAuth(res.token, res.user)
    posthog.capture('user_logged_in')
    ElMessage.success('登录成功')
    const redirect = String(route.query.redirect ?? '')
    router.push(redirect || '/')
  } catch (e: any) {
    ElMessage.error(e.reason === 'bad_credentials' ? '手机号或密码错误' : e.message)
  } finally {
    loading.value = false
  }
}

function goRegister() {
  const redirect = String(route.query.redirect ?? '')
  router.push(redirect ? `/register?redirect=${encodeURIComponent(redirect)}` : '/register')
}
</script>

<template>
  <div class="login page-container">
    <div class="card form-card">
      <h2 class="page-title">登录</h2>
      <el-input v-model="phone" placeholder="手机号" size="large" class="field" />
      <el-input v-model="password" type="password" placeholder="密码" size="large" show-password class="field" @keyup.enter="onSubmit" />
      <el-button type="primary" size="large" :loading="loading" class="field" @click="onSubmit">登录</el-button>
      <div class="muted center">
        还没有账号？<el-button link type="primary" @click="goRegister">去注册</el-button>
        （演示账号 13800000001 / 123456）
      </div>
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
.center {
  text-align: center;
}
</style>
