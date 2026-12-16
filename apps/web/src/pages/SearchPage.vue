<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { search, getHotKeywords } from '@/api'
import type { ProductCard, ContentCard } from '@/api/types'
import { ElMessage } from 'element-plus'
import posthog from 'posthog-js'

const router = useRouter()

const keyword = ref('')
const hotKeywords = ref<string[]>([])
const products = ref<ProductCard[]>([])
const contents = ref<ContentCard[]>([])
const resultCount = ref(0)
const searched = ref(false)
const loading = ref(false)

onMounted(async () => {
  try {
    hotKeywords.value = await getHotKeywords()
  } catch (e: any) {
    ElMessage.error(e.message)
  }
})

async function submit(source: 'input' | 'history' | 'hot') {
  const kw = keyword.value.trim()
  if (!kw) return
  searched.value = true
  await loadResults(kw)
  posthog.capture('search_performed', {
    keyword_length: kw.length,
    source,
    result_count: resultCount.value,
  })
}

async function loadResults(kw: string) {
  loading.value = true
  try {
    const res = await search({ keyword: kw, page: 1, pageSize: 10 })
    products.value = res.products
    contents.value = res.contents
    resultCount.value = res.resultCount
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}

function onResultClick(resultType: 'product' | 'content', id: number, _position: number) {
  router.push(`/${resultType === 'product' ? 'product' : 'content'}/${id}`)
}
</script>

<template>
  <div class="search-page">
    <div class="search-bar">
      <el-input
        v-model="keyword"
        placeholder="搜索商品或内容"
        clearable
        size="large"
        @keyup.enter="submit('input')"
      />
      <el-button type="primary" size="large" @click="submit('input')">搜索</el-button>
    </div>

    <div v-if="hotKeywords.length" class="hot">
      <span class="muted">热门搜索：</span>
      <el-tag v-for="kw in hotKeywords" :key="kw" class="hot-tag" effect="plain" @click="keyword = kw; submit('hot')">
        {{ kw }}
      </el-tag>
    </div>

    <div v-loading="loading" class="results">
      <template v-if="searched">
        <el-empty v-if="!resultCount && !loading" description="没有找到相关结果" />

        <template v-else>
          <h3 class="section-title">商品（{{ products.length }}）</h3>
          <div class="grid">
            <div v-for="(p, i) in products" :key="p.id" class="result-card" @click="onResultClick('product', p.id, i)">
              <img :src="p.cover" :alt="p.title" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
              <div class="title">{{ p.title }}</div>
              <div class="price">￥{{ p.price }}</div>
            </div>
          </div>

          <h3 class="section-title">内容（{{ contents.length }}）</h3>
          <div class="grid">
            <div v-for="(c, i) in contents" :key="c.id" class="result-card" @click="onResultClick('content', c.id, i)">
              <img v-if="c.cover" :src="c.cover" :alt="c.title" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />
              <div class="title">{{ c.title }}</div>
              <div class="muted">{{ c.type === 'video' ? '视频' : '图文' }} · {{ c.authorName }}</div>
            </div>
          </div>
        </template>
      </template>
      <el-empty v-else description="输入关键词开始搜索" />
    </div>
  </div>
</template>

<style scoped>
.search-bar {
  display: flex;
  gap: 10px;
  max-width: 560px;
}
.hot {
  margin: 12px 0;
  display: flex;
  gap: 8px;
  align-items: center;
  flex-wrap: wrap;
}
.hot-tag {
  cursor: pointer;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}
.result-card {
  background: #fff;
  border-radius: 10px;
  padding: 10px;
  cursor: pointer;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.06);
}
.result-card .cover {
  width: 100%;
  height: 140px;
  object-fit: cover;
  border-radius: 8px;
  background: #eef0f3;
}
.title {
  margin-top: 6px;
  font-size: 14px;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}
</style>
