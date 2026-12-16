import { defineStore } from 'pinia'
import posthog from 'posthog-js'
import { me } from '@/api'
import type { User } from '@/api/types'

// 以后端用户主键作为 distinct id；手机号、昵称等放到 person 属性
function identifyUser(user: User): void {
  if (!posthog.__loaded || user.id == null) return
  posthog.identify(String(user.id), {
    phone: user.phone,
    nickname: user.nickname,
    invite_code: user.inviteCode,
  })
}

function parseUser(): User | null {
  try {
    const raw = localStorage.getItem('lp_user')
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export const useUserStore = defineStore('user', {
  state: () => ({
    token: localStorage.getItem('lp_token') || '',
    user: parseUser(),
  }),
  actions: {
    setAuth(token: string, user: User) {
      this.token = token
      this.user = user
      localStorage.setItem('lp_token', token)
      localStorage.setItem('lp_user', JSON.stringify(user))
      identifyUser(user)
    },
    async fetchMe() {
      const user = await me()
      this.user = user
      localStorage.setItem('lp_user', JSON.stringify(user))
      identifyUser(user)
    },
    clearAuth() {
      this.token = ''
      this.user = null
      localStorage.removeItem('lp_token')
      localStorage.removeItem('lp_user')
    },
    async logout() {
      this.clearAuth()
      if (posthog.__loaded) posthog.reset()
      window.location.href = '/login'
    },
  },
})
