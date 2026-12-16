import { defineStore } from 'pinia'
import { me } from '@/api'
import type { User } from '@/api/types'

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
    },
    async fetchMe() {
      const user = await me()
      this.user = user
      localStorage.setItem('lp_user', JSON.stringify(user))
    },
    clearAuth() {
      this.token = ''
      this.user = null
      localStorage.removeItem('lp_token')
      localStorage.removeItem('lp_user')
    },
    async logout() {
      this.clearAuth()
      window.location.href = '/login'
    },
  },
})
