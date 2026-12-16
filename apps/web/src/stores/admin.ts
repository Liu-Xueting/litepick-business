import { defineStore } from 'pinia'
import posthog from 'posthog-js'
import { ElMessage } from 'element-plus'
import { adminLogin, adminMe, adminCompleteGuide } from '@/api/admin'
import type { AdminInfo } from '@/api/admin'

export type GuideStep = 'create_product' | 'create_activity' | 'view_dashboard'

interface GuideState {
  create_product: boolean
  create_activity: boolean
  view_dashboard: boolean
  viewAt: number
}

function parseUser(): AdminInfo | null {
  try {
    const raw = localStorage.getItem('lp_admin_user')
    return raw ? (JSON.parse(raw) as AdminInfo) : null
  } catch {
    return null
  }
}

// 管理员与普通用户的自增 id 可能重复，加前缀避免合并成同一个 person
function identifyAdmin(admin: AdminInfo): void {
  if (!posthog.__loaded || admin.id == null) return
  posthog.identify(`admin_${admin.id}`, {
    username: admin.username,
    nickname: admin.nickname,
    role: admin.role,
    is_admin: true,
  })
}

function guideKey(adminId: number | undefined): string {
  return `lp_admin_guide_${adminId ?? 0}`
}

function parseGuide(adminId: number | undefined): GuideState {
  try {
    const raw = localStorage.getItem(guideKey(adminId))
    if (raw) return JSON.parse(raw) as GuideState
  } catch {
    /* 忽略解析失败 */
  }
  return { create_product: false, create_activity: false, view_dashboard: false, viewAt: 0 }
}

export const useAdminStore = defineStore('admin', {
  state: () => ({
    token: localStorage.getItem('lp_admin_token') || '',
    user: parseUser(),
    guideSteps: parseGuide(parseUser()?.id) as GuideState,
  }),
  getters: {
    allGuideDone(state): boolean {
      return state.guideSteps.create_product && state.guideSteps.create_activity && state.guideSteps.view_dashboard
    },
  },
  actions: {
    async login(payload: { username: string; password: string; anonymousId?: string }): Promise<AdminInfo> {
      const { token, admin } = await adminLogin(payload)
      localStorage.setItem('lp_admin_token', token)
      localStorage.setItem('lp_admin_user', JSON.stringify(admin))
      this.token = token
      this.user = admin
      identifyAdmin(admin)
      return admin
    },
    async loadMe(): Promise<void> {
      try {
        const admin = await adminMe()
        this.user = admin
        localStorage.setItem('lp_admin_user', JSON.stringify(admin))
        identifyAdmin(admin)
      } catch {
        this.clearAuth()
      }
    },
    logout(): void {
      this.clearAuth()
      if (posthog.__loaded) posthog.reset()
    },
    clearAuth(): void {
      this.token = ''
      this.user = null
      localStorage.removeItem('lp_admin_token')
      localStorage.removeItem('lp_admin_user')
    },
    // 新手引导首次曝光：记录 viewAt
    startGuideIfNeeded(): boolean {
      if (!this.user || this.user.guideCompleted) return false
      const steps = parseGuide(this.user.id)
      if (!steps.viewAt) {
        steps.viewAt = Date.now()
        localStorage.setItem(guideKey(this.user.id), JSON.stringify(steps))
      }
      this.guideSteps = steps
      return true
    },
    async markGuideStep(step: GuideStep): Promise<void> {
      if (!this.user) return
      if (this.guideSteps[step]) return
      this.guideSteps[step] = true
      localStorage.setItem(guideKey(this.user.id), JSON.stringify(this.guideSteps))
      if (this.allGuideDone && !this.user.guideCompleted) {
        try {
          const res = await adminCompleteGuide()
          this.user = { ...this.user, guideCompleted: res.guideCompleted }
          localStorage.setItem('lp_admin_user', JSON.stringify(this.user))
        } catch {
          /* 完成引导接口失败不阻塞页面 */
        }
        ElMessage.success('新手引导已完成')
      }
    },
    // 保留空实现，避免大改页面调用
    trackFeature(_feature: string): void {
      /* 埋点已移除，保留空实现 */
    },
  },
})
