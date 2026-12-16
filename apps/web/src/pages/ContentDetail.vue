<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { getContent, likeContent, collectContent, commentContent } from '@/api'
import type { ContentDetail } from '@/api/types'
import { ElMessage } from 'element-plus'
import { useUserStore } from '@/stores/user'

const route = useRoute()
const router = useRouter()
const userStore = useUserStore()

const contentId = computed(() => Number(route.params.id as string))
const content = ref<ContentDetail | null>(null)
const loading = ref(true)
const commentInput = ref('')

onMounted(async () => {
  try {
    content.value = await getContent(contentId.value)
  } catch (e: any) {
    ElMessage.error(e.message)
  } finally {
    loading.value = false
  }
})

// ---------- 互动 ----------
async function onLike() {
  if (!content.value) return
  try {
    const res = await likeContent(contentId.value)
    content.value.liked = res.liked
    content.value.likeCount = res.likeCount
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onCollect() {
  if (!content.value) return
  try {
    const res = await collectContent(contentId.value)
    content.value.collected = res.collected
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onComment() {
  if (!content.value || !commentInput.value.trim()) return
  const body = commentInput.value.trim()
  try {
    const res = await commentContent(contentId.value, body)
    content.value.comments.push(res.comment)
    content.value.commentCount = res.commentCount
    commentInput.value = ''
    ElMessage.success('评论成功')
  } catch (e: any) {
    ElMessage.error(e.message)
  }
}

async function onShare() {
  const link = `${location.origin}/content/${contentId.value}?sharer=${userStore.user?.id ?? 0}&channel=link`
  try {
    await navigator.clipboard.writeText(link)
    ElMessage.success('链接已复制，快去分享吧')
  } catch {
    // 剪贴板失败时回退提示
    ElMessage.info(`分享链接：${link}`)
  }
}

function goBack() {
  router.back()
}
</script>

<template>
  <div v-loading="loading" class="detail page-container">
    <template v-if="content">
      <el-button link @click="goBack">← 返回</el-button>
      <div class="card article">
        <h1 class="page-title">{{ content.title }}</h1>
        <div class="muted meta">
          {{ content.authorName }} · 点赞 {{ content.likeCount ?? 0 }} · 收藏 {{ content.collectCount ?? 0 }} · 评论 {{ content.commentCount ?? 0 }}
        </div>

        <video
          v-if="content.type === 'video' && content.videoUrl"
          :src="content.videoUrl"
          controls
          class="video"
        ></video>

        <img v-if="content.cover" :src="content.cover" :alt="content.title" class="cover" @error="(e: Event) => ((e.target as HTMLImageElement).style.visibility = 'hidden')" />

        <div class="body">{{ content.body }}</div>

        <div class="actions">
          <el-button :type="content.liked ? 'primary' : 'default'" @click="onLike">
            {{ content.liked ? '已点赞' : '点赞' }}（{{ content.likeCount ?? 0 }}）
          </el-button>
          <el-button :type="content.collected ? 'success' : 'default'" @click="onCollect">
            {{ content.collected ? '已收藏' : '收藏' }}
          </el-button>
          <el-button @click="onShare">分享</el-button>
        </div>

        <div class="comments">
          <h3 class="section-title">评论（{{ content.commentCount ?? 0 }}）</h3>
          <div class="comment-input">
            <el-input v-model="commentInput" placeholder="说点什么吧…" @keyup.enter="onComment" />
            <el-button type="primary" @click="onComment">发表</el-button>
          </div>
          <div v-for="cm in content.comments" :key="cm.id" class="comment">
            <div class="muted">{{ cm.nickname }} · {{ cm.createdAt }}</div>
            <div>{{ cm.body }}</div>
          </div>
          <el-empty v-if="!content.comments.length" description="暂无评论" :image-size="60" />
        </div>
      </div>
    </template>
  </div>
</template>

<style scoped>
.article {
  max-width: 760px;
  margin: 0 auto;
}
.video,
.cover {
  width: 100%;
  border-radius: 8px;
  margin: 12px 0;
  background: #eef0f3;
}
.body {
  white-space: pre-wrap;
  line-height: 1.8;
  margin-top: 12px;
}
.actions {
  margin-top: 16px;
  display: flex;
  gap: 10px;
}
.comments {
  margin-top: 24px;
  border-top: 1px solid #f0f0f0;
  padding-top: 12px;
}
.comment-input {
  display: flex;
  gap: 8px;
  margin-bottom: 12px;
}
.comment {
  padding: 8px 0;
  border-bottom: 1px dashed #f0f0f0;
}
</style>
