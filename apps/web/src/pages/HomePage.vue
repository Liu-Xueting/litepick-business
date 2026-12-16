<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { getFeed, getBanners, getCategories, getProducts } from '@/api'
import type { FeedItem, Banner, Category, ProductCard } from '@/api/types'
import FeedCard from '@/components/FeedCard.vue'
import BannerCard from '@/components/BannerCard.vue'
import ProductCardView from '@/components/ProductCardView.vue'
import { ElMessage } from 'element-plus'
import { useExperimentStore } from '@/stores/experiment'

const router = useRouter()
const expStore = useExperimentStore()

const banners = ref<Banner[]>([])
const categories = ref<Category[]>([])
const activeCategory = ref<number | null>(null)
const categoryProducts = ref<ProductCard[]>([])

const feedList = ref<FeedItem[]>([])
const feedPage = ref(1)
const hasMore = ref(true)
const loading = ref(false)

// home_layout 实验：B 双列瀑布流，A/未命中单列大卡
const variant = computed(() => expStore.variantOf('home_layout'))
const layoutB = computed(() => variant.value === 'B')

onMounted(async () => {
  try {
    const [bannerList, categoryList] = await Promise.all([getBanners(), getCategories()])
    banners.value = bannerList
    categories.value = categoryList
  } catch (e: any) {
    ElMessage.error(e.message)
  }
  await loadFeed()
})

async function loadFeed() {
  loading.value = true
  try {
    const res = await getFeed({ page: feedPage.value, pageSize: 10 })
    feedList.value.push(...res.list)
    hasMore.value = res.hasMore
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}

function onLoadMore() {
  feedPage.value += 1
  void loadFeed()
}

async function onSelectCategory(categoryId: number | null, _position = 0) {
  activeCategory.value = categoryId
  if (categoryId === null) return
  loading.value = true
  try {
    const res = await getProducts({ categoryId, page: 1, pageSize: 20 })
    categoryProducts.value = res.list
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="home">
    <!-- Banner 区 -->
    <div v-if="banners.length" class="banner-row">
      <BannerCard v-for="(b, i) in banners" :key="b.id" :banner="b" :position="i" />
    </div>

    <!-- 分类 Tab -->
    <div class="category-tabs">
      <el-tag
        :type="activeCategory === null ? 'primary' : 'info'"
        effect="plain"
        class="tab"
        @click="onSelectCategory(null)"
      >
        推荐
      </el-tag>
      <el-tag
        v-for="(c, i) in categories"
        :key="c.id"
        :type="activeCategory === c.id ? 'primary' : 'info'"
        effect="plain"
        class="tab"
        @click="onSelectCategory(c.id, i + 1)"
      >
        {{ c.name }}
      </el-tag>
    </div>

    <div v-loading="loading" class="content-area">
      <!-- 选中分类：商品网格 -->
      <template v-if="activeCategory !== null">
        <div class="grid">
          <ProductCardView
            v-for="(p, i) in categoryProducts"
            :key="p.id"
            :product="p"
            :position="i"
            page-id="home"
          />
        </div>
        <el-empty v-if="!categoryProducts.length && !loading" description="该分类暂无商品" />
      </template>

      <!-- 未选分类：混排信息流 -->
      <template v-else>
        <div :class="layoutB ? 'feed-grid' : 'feed-list'">
          <FeedCard v-for="(item, i) in feedList" :key="i" :item="item" :position="i" />
        </div>
        <div class="load-more">
          <el-button v-if="hasMore" :loading="loading" @click="onLoadMore">加载更多</el-button>
          <span v-else class="muted">没有更多了</span>
        </div>
      </template>
    </div>
  </div>
</template>

<style scoped>
.banner-row {
  display: flex;
  gap: 12px;
  overflow-x: auto;
}
.category-tabs {
  display: flex;
  gap: 8px;
  margin: 14px 0;
  flex-wrap: wrap;
}
.tab {
  cursor: pointer;
}
.content-area {
  min-height: 200px;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
  gap: 12px;
}
.feed-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.feed-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 12px;
}
.load-more {
  text-align: center;
  padding: 16px 0;
}
</style>
