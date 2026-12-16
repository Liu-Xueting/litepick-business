import { defineStore } from 'pinia'
import { getActiveExperiments } from '@/api'
import { getClientId } from '@/utils/clientId'

function loadCachedVariants(): Record<string, string> {
  try {
    const raw = localStorage.getItem('lp_experiments')
    return raw ? (JSON.parse(raw) as Record<string, string>) : {}
  } catch {
    return {}
  }
}

// FNV-1a 32bit 哈希
function fnv1a(str: string): number {
  let hash = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    hash ^= str.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193)
  }
  return hash >>> 0
}

// 按 clientId 分桶：命中流量内偶数 A / 奇数 B
function bucketVariant(experimentKey: string, clientId: string, trafficPct: number): string {
  const bucket = fnv1a(`${experimentKey}:${clientId}`) % 100
  if (bucket >= trafficPct) return ''
  return bucket % 2 === 0 ? 'A' : 'B'
}

export const useExperimentStore = defineStore('experiment', {
  state: () => ({
    variants: loadCachedVariants() as Record<string, string>,
    ready: false,
  }),
  actions: {
    async init() {
      if (this.ready) return
      try {
        const configs = await getActiveExperiments()
        const clientId = getClientId()
        const variants: Record<string, string> = {}
        for (const c of configs) {
          const v = bucketVariant(c.experimentKey, clientId, c.trafficPct)
          if (v) variants[c.experimentKey] = v
        }
        this.variants = variants
        localStorage.setItem('lp_experiments', JSON.stringify(variants))
      } catch {
        // 接口失败时按本地缓存分流，不阻塞业务
      } finally {
        this.ready = true
      }
    },
    variantOf(key: string): string {
      return this.variants[key] || ''
    },
  },
})
