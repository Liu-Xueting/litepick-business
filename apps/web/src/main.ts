import { createApp } from 'vue'
import { createPinia } from 'pinia'
import posthog from 'posthog-js'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import App from './App.vue'
import router from './router'
import { useUserStore } from './stores/user'
import './styles/main.css'

// 缺少 token 时不初始化 PostHog，避免传入空值或占位符
const posthogToken = import.meta.env.VITE_POSTHOG_PROJECT_TOKEN?.trim()

if (posthogToken) {
  posthog.init(posthogToken, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com',
    defaults: '2026-01-30',
    // 仅导出通过 posthog.logger 显式写入的日志，不开启 captureConsoleLogs
    logs: {
      serviceName: 'litepick-web',
      environment: import.meta.env.MODE,
    },
  })
  posthog.logger.info('web app started', { mode: import.meta.env.MODE })
} else if (import.meta.env.DEV) {
  console.error(
    'VITE_POSTHOG_PROJECT_TOKEN variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once VITE_POSTHOG_PROJECT_TOKEN is configured',
  )
}

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)
app.use(ElementPlus, { locale: zhCn })

app.config.errorHandler = (err) => {
  // 上报未捕获的 Vue 错误到 PostHog（未初始化时为 no-op）
  posthog.captureException(err)
  console.error(err)
}

async function bootstrap() {
  // 已登录用户校验：/auth/me 失败则清登录态
  const userStore = useUserStore()
  if (userStore.token) {
    try {
      await userStore.fetchMe()
    } catch {
      userStore.clearAuth()
    }
  }
  app.mount('#app')
}

void bootstrap()
