import { createApp } from 'vue'
import { createPinia } from 'pinia'
import ElementPlus from 'element-plus'
import 'element-plus/dist/index.css'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
import App from './App.vue'
import router from './router'
import { useUserStore } from './stores/user'
import './styles/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)
app.use(ElementPlus, { locale: zhCn })

app.config.errorHandler = (err) => {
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
