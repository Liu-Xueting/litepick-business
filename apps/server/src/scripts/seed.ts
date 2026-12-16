/**
 * 种子脚本：清空全部业务/分析表后重建 14 天演示数据
 * 运行：pnpm --filter @litepick/server seed （ts-node src/scripts/seed.ts）
 * 仅开发环境使用；固定随机种子，可重复执行（幂等）。
 */
import { NestFactory } from '@nestjs/core'
import { DataSource } from 'typeorm'
import { randomUUID } from 'crypto'
import { hashSync } from 'bcryptjs'
import { AppModule } from '../app.module'
import {
  ALL_ENTITIES,
  Address,
  AdminUser,
  Category,
  Content,
  ContentCollect,
  ContentLike,
  Comment,
  Coupon,
  Activity,
  Banner,
  Cart,
  CartItem,
  Campaign,
  Experiment,
  LandingPage,
  LoginLog,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductSku,
  Refund,
  RiskRecord,
  UserCoupon,
  User,
} from '../database/entities'

// ============================================================
// 随机数（mulberry32，固定种子保证可复现）
// ============================================================
function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const rnd = mulberry32(20260101)
const ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1))
const rf = (a: number, b: number) => a + rnd() * (b - a)
const pick = <T>(arr: T[]): T => arr[Math.floor(rnd() * arr.length)]
const chance = (p: number) => rnd() < p
const uuid = () => randomUUID()
const round2 = (n: number) => Math.round(n * 100) / 100

// ============================================================
// 基础数据常量
// ============================================================
const NICKNAMES = ['小鹿', '阿哲', '桃子', '大熊', '糯米', '青柠', '北北', '糖糖', '老白', '柚子', '小满', '阿岚', '团子', '南风', '橘子', '喵喵', '石头', '阿雅', '布丁', '小舟']
const phoneOf = (i: number) => '138' + String(i).padStart(8, '0')
const CITIES: Array<[string, string]> = [
  ['浙江省', '杭州市'],
  ['广东省', '广州市'],
  ['上海市', '上海市'],
  ['北京市', '北京市'],
  ['四川省', '成都市'],
]
const CATEGORY_NAMES = ['咖啡茶饮', '数码配件', '家居好物', '美妆个护', '服饰鞋包']
const PRODUCT_TITLES: string[][] = [
  ['冷萃黑咖啡液 10 条装', '桂花拿铁冻干粉', '手冲耶加雪菲咖啡豆 250g', '生椰拿铁浓缩液', '茉莉花茶冷泡包', '抹茶拿铁粉 20 条装', '燕麦奶 1L 六连包', '挂耳咖啡混合装 30 包', '乌龙茶原液浓缩', '青稞奶茶粉罐装'],
  ['无线降噪耳机 Pro', '机械键盘 87 键', '氮化镓 65W 充电器', '磁吸移动电源 10000mAh', '蓝牙音箱 mini', '4K 便携显示器', 'Type-C 扩展坞 8 合 1', '轻量化电竞鼠标', '手机散热背夹', '三合一数据线 1.2m'],
  ['香薰蜡烛礼盒', '记忆棉护颈枕', '静音上加水加湿器', '收纳箱三件套', '保温杯 500ml', '懒人沙发豆袋', '护眼折叠台灯', '免打孔置物架', '双人电热毯', '免钉厨房挂钩套装'],
  ['护手霜礼盒', '氨基酸洁面乳', '烟酰胺精华液', '玻尿酸面膜 25 片', '控油洗发水', '清馨香体喷雾', '滋润唇膏', '烟酰胺身体乳', '美妆蛋套装', '温和卸妆水'],
  ['法式碎花连衣裙', '直筒牛仔裤', '厚底老爹鞋', '通勤双肩包', '羊毛围巾', '白色帆布鞋', '针织开衫', '宽松连帽卫衣', '渔夫帽', '简约皮带'],
]
const CONTENT_TITLES_ARTICLE = [
  '打工人续命指南：冷萃咖啡液横向测评', '百元内降噪耳机怎么选？这篇讲透', '换季护肤流程复盘：从洁面到面霜', '小户型收纳改造记：三件套真的够用',
  '秋天的第一杯拿铁，在家 3 分钟搞定', '机械键盘轴体入门：青轴红轴茶轴', '一条牛仔裤的 7 种穿法', '香水以免洗护手霜打开：办公室体面学',
  '独居青年的电热毯安全使用手册', '面膜成分表避坑：玻尿酸不是万能', '露营咖啡装备清单：轻量化优先', '通勤双肩包选购：容量与承重的平衡',
  '秋冬围巾系法合集：保暖又显脸小', '宿舍党桌面升级：台灯与扩展坞',
]
const CONTENT_TITLES_VIDEO = [
  'vlog｜咖啡液 10 种喝法实测', '开箱｜降噪耳机一周体验', '手把手教你调一杯桂花拿铁', '沉浸式收纳改造小房间', '干皮救星？精华液上脸实测', '老爹鞋穿搭一周不重样',
]
const AUTHOR_NAMES = ['鹿酱测评', '数码老王', '家居小站', '美妆课代表', '穿搭日记']
const ACTIVITY_DEFS = [
  { title: '新春领券中心', type: 'coupon_center' },
  { title: '咖啡品类日', type: 'seckill' },
  { title: '数码焕新周', type: 'coupon_center' },
  { title: '美妆上新季', type: 'seckill' },
  { title: '服饰清仓特卖', type: 'coupon_center' },
]
const CHANNELS: Array<{ source: string; medium: string; campaign: string; cost: number; slug: string }> = [
  { source: 'douyin', medium: 'cpc', campaign: 'spring_sale', cost: 5000, slug: 'spring-sale' },
  { source: 'weibo', medium: 'display', campaign: 'digital_week', cost: 3000, slug: 'digital-week' },
  { source: 'xiaohongshu', medium: 'social', campaign: 'coffee_day', cost: 2000, slug: 'coffee-day' },
  { source: 'wechat_search', medium: 'cpc', campaign: 'beauty_new', cost: 1500, slug: 'beauty-new' },
  { source: 'bilibili', medium: 'display', campaign: 'dress_look', cost: 800, slug: 'dress-look' },
]
const SEARCH_KEYWORDS = ['咖啡', '耳机', '护手霜', '机械键盘', '连衣裙', '面膜', '运动鞋', '台灯', '保温杯', '精华液']
const NO_RESULT_KEYWORDS = ['投影仪', '无人机']
const REFORM_PAIRS: Array<[string, string]> = [['咖啡', '黑咖啡'], ['耳机', '降噪耳机']]
const COMMENT_BODIES = ['写得很实用，收藏了', '正好想买，参考一下', '博主用心了，图文很清晰', '已下单，期待到货', '这个测评太及时了', '求个链接！', '视频拍得真不错', '同款用过半年，确实好用']
const GUIDE_STEPS = ['browse_product', 'collect_content', 'add_to_cart']
const PRODUCT_DETAIL_SENTENCE = '这款商品精选优质原料，工艺细节到位，日常使用顺手省心。包装扎实，物流较快，整体体验超出预期，适合自用也适合送人。'
const PERF_PAGES = ['home', 'product_detail', 'content_detail', 'search', 'cart', 'order_list']
const API_PATHS = ['/api/home/feed', '/api/products/:id', '/api/orders', '/api/contents', '/api/search', '/api/coupons']

// ============================================================
// 时间工具（过去 14 天：day 0 = 13 天前，day 13 = 今天）
// ============================================================
const NOW = Date.now()
function dayStart(day: number): number {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d.getTime() - (13 - day) * 86400000
}
function mkTime(day: number, minutes: number): number {
  let t = dayStart(day) + minutes * 60000
  if (day === 13) t = Math.min(t, NOW - ri(1, 5) * 60000)
  return Math.max(t, dayStart(day))
}
function dateOf(ms: number): Date {
  return new Date(ms)
}

// ============================================================
// SVG 占位图（内联 data URI，不依赖外网）
// ============================================================
function svgUri(hue: number, label: string): string {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="600"><rect width="100%" height="100%" fill="hsl(${hue},60%,85%)"/><text x="50%" y="50%" font-size="36" text-anchor="middle" fill="#333">${label}</text></svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

// ============================================================
// 事件收集结构
// ============================================================
interface Utm {
  source: string
  medium: string
  campaign: string
}
interface Device {
  deviceType: string
  os: string
  browser: string
  screen: string
  network: string
}
interface CartLine {
  productId: number
  skuId: number
  title: string
  price: number
  qty: number
}
interface UcRef {
  couponId: number
  used: boolean
  ucRow: Record<string, unknown>
}
interface UserPlan {
  id: number
  phone: string
  nickname: string
  inviteCode: string
  inviterId: number | null
  birth: number
  guideStep: number
  utm: Utm | null
  anon: string
  dev: Device
  exp: Record<string, string>
  uc: UcRef[]
}
interface Sess {
  day: number
  sid: string
  anon: string
  dev: Device
  uid: number | null
  user: UserPlan | null
  utm: Utm | null
  exp: Record<string, string>
  t: number
  cart: CartLine[]
  homeExposureDone: boolean
  pdpExposureDone: boolean
}

// 埋点改为空操作：保留调用点以维持业务流程时间推进语义，不再收集事件
function pushE(
  name: string,
  s: Sess,
  o: {
    pageId?: string
    props?: Record<string, unknown>
    platform?: 'web' | 'server' | 'admin'
    t?: number
    uid?: number | null
    anon?: string
    referrer?: string | null
    utm?: Utm | null
  } = {}
): void {
  void name
  void s
  void o
}
function step(s: Sess, secMin = 30): void {
  s.t = Math.min(s.t + ri(secMin, secMin * 5) * 1000, NOW - 30000)
}

// ============================================================
// 业务行收集结构
// ============================================================
const orders: any[] = []
let orderSeq = 1
const payments: any[] = []
const refunds: any[] = []
const ucRows: Record<string, unknown>[] = []
const comments: any[] = []
const likes: any[] = []
const collects: any[] = []
const riskRows: any[] = []
const loginLogRows: any[] = []
const cartsMap = new Map<number, CartLine[]>()
const couponClaimedCount: Record<number, number> = {}
const likeCnt = new Map<number, number>()
const collectCnt = new Map<number, number>()
const commentCnt = new Map<number, number>()

const coupons: any[] = []
const users: UserPlan[] = []
let products: any[] = []
let skus: any[] = []
let contents: any[] = []
let activities: any[] = []

// ============================================================
// 辅助：设备 / 商品 / 内容
// ============================================================
function makeDevice(): Device {
  const mobile = chance(0.6)
  return mobile
    ? { deviceType: pick(['mobile', 'mobile', 'tablet']), os: pick(['iOS', 'Android']), browser: pick(['Safari', 'Chrome', 'WeChat']), screen: pick(['390x844', '414x896', '768x1024']), network: pick(['wifi', '4g', '5g']) }
    : { deviceType: 'desktop', os: 'Windows', browser: pick(['Chrome', 'Edge']), screen: '1920x1080', network: 'wifi' }
}
function skusOf(productId: number) {
  return skus.filter((x) => x.productId === productId)
}
function randomContentId(): number {
  return ri(1, contents.length)
}
function randomProductId(): number {
  return ri(1, products.length)
}

// ============================================================
// 会话级流程
// ============================================================
function makeSess(day: number, sid: string, anon: string, user: UserPlan | null, anonymousBrowse = false): Sess {
  const exp = user
    ? { home_layout: user.exp.home_layout, pdp_buy_cta: user.exp.pdp_buy_cta }
    : { home_layout: chance(0.5) ? 'A' : 'B', pdp_buy_cta: chance(0.5) ? 'A' : 'B' }
  const nowD = new Date()
  const currentMin = nowD.getHours() * 60 + nowD.getMinutes()
  // 今天的会话从更早的时段开始，留出足够时间让会话内事件时间严格递增（避免被 NOW 截断到同一时刻）
  const startMin = day === 13 ? ri(0, Math.max(0, currentMin - 240)) : ri(480, 1320)
  return {
    day,
    sid,
    anon,
    dev: user ? user.dev : makeDevice(),
    uid: anonymousBrowse ? null : user?.id ?? null,
    user: anonymousBrowse ? null : user,
    utm: null,
    exp,
    t: mkTime(day, startMin),
    cart: [],
    homeExposureDone: false,
    pdpExposureDone: false,
  }
}

function landingEntry(s: Sess, ch: Utm, landingId: number, campaignId: number): void {
  s.utm = ch
  pushE('landing_view', s, {
    pageId: 'landing',
    referrer: `https://www.${ch.source}.com/`,
    props: { landing_id: landingId, campaign_id: campaignId, utm_source: ch.source, utm_medium: ch.medium, utm_campaign: ch.campaign },
  })
  step(s)
  if (chance(0.6)) {
    pushE('click_landing_cta', s, { props: { landing_id: landingId, cta_id: 'cta_main' } })
    step(s)
  }
}

function homePage(s: Sess, fromPage: string): void {
  pushE('page_view', s, { pageId: 'home', props: { page_name: '首页', from_page: fromPage } })
  if (!s.homeExposureDone) {
    pushE('experiment_exposure', s, { pageId: 'home', props: { experiment_key: 'home_layout', variant: s.exp.home_layout, page_id: 'home', bucket_key: 'seed-bucket' } })
    s.homeExposureDone = true
  }
  step(s)
  const bCount = chance(0.6) ? 2 : 1
  for (let b = 1; b <= bCount; b++) {
    pushE('banner_expose', s, { props: { banner_id: b, position: b - 1 } })
  }
  if (chance(0.25)) {
    const b = ri(1, 4)
    pushE('banner_click', s, { props: { banner_id: b, position: b - 1, target_type: 'product', target_id: randomProductId() } })
    step(s)
  }
  if (chance(0.4)) {
    pushE('click_category_tab', s, { props: { category_id: ri(1, 5), position: ri(0, 4) } })
    step(s)
  }
  const loads = ri(2, 3)
  for (let l = 1; l <= loads; l++) {
    const exposed: Array<{ type: string; id: number; pos: number; st: string }> = []
    for (let pos = 0; pos <= 9; pos++) {
      const isContent = chance(0.4)
      const id = isContent ? randomContentId() : randomProductId()
      const st = pick(['rec', 'hot', 'random'])
      exposed.push({ type: isContent ? 'content' : 'product', id, pos, st })
      pushE('expose_feed_item', s, { props: { item_type: isContent ? 'content' : 'product', item_id: id, position: pos, rec_strategy: st, exp_variant: s.exp.home_layout } })
    }
    const clicks = exposed.filter((e) => chance(s.exp.home_layout === 'B' ? 0.22 : 0.15)).slice(0, 3)
    for (const c of clicks) {
      step(s)
      pushE('click_feed_item', s, { props: { item_type: c.type, item_id: c.id, position: c.pos, rec_strategy: c.st } })
      if (c.type === 'content') contentFlow(s, c.id, 'home', c.st)
      else productFlow(s, c.id, 'home', c.st)
    }
    if (l < loads) {
      step(s)
      pushE('feed_load_more', s, { props: { page_no: l + 1, loaded_count: 10 } })
    }
  }
  if (s.uid != null && chance(0.3)) {
    step(s)
    pushE('page_view', s, { pageId: 'me', props: { page_name: '我的', from_page: 'home' } })
    step(s)
  }
}

function contentFlow(s: Sess, contentId: number, fromPage: string, strategy: string): void {
  const c = contents[contentId - 1]
  pushE('page_view', s, { pageId: 'content_detail', props: { page_name: '内容详情', from_page: fromPage } })
  pushE('content_view', s, { pageId: 'content_detail', props: { content_id: contentId, from_page: fromPage, position: 0, rec_strategy: strategy } })
  step(s, 60)
  if (c.type === 'video') {
    pushE('content_play_start', s, { pageId: 'content_detail', props: { content_id: contentId, video_id: contentId, autoplay: false } })
    if (chance(0.2)) {
      step(s, 90)
      pushE('content_play_pause', s, { pageId: 'content_detail', props: { content_id: contentId, current_time_ms: ri(2000, 60000) } })
      step(s, 60)
    }
    const completed = chance(0.6)
    step(s, 120)
    pushE('content_play_complete', s, { pageId: 'content_detail', props: { content_id: contentId, watch_pct: completed ? ri(90, 100) : ri(10, 60), watch_ms: ri(15000, 120000), completed } })
  } else {
    const marks = [25, 50, 75, 100]
    const probs = [0.9, 0.7, 0.5, 0.35]
    for (let i = 0; i < marks.length; i++) {
      if (chance(probs[i])) {
        step(s, 60)
        pushE('content_read_progress', s, { pageId: 'content_detail', props: { content_id: contentId, progress: marks[i], dwell_ms: ri(8000, 60000) } })
      }
    }
  }
  if (chance(0.15)) {
    step(s, 45)
    const action = chance(0.9) ? 'like' : 'unlike'
    pushE('content_like', s, { pageId: 'content_detail', props: { content_id: contentId, action } })
    if (action === 'like' && s.uid != null) {
      likeCnt.set(contentId, (likeCnt.get(contentId) ?? 0) + 1)
      likes.push({ contentId, userId: s.uid, createdAt: dateOf(s.t) })
    }
  }
  if (chance(0.1)) {
    step(s, 45)
    pushE('content_collect', s, { pageId: 'content_detail', props: { content_id: contentId, action: 'collect' } })
    if (s.uid != null) {
      collectCnt.set(contentId, (collectCnt.get(contentId) ?? 0) + 1)
      collects.push({ contentId, userId: s.uid, createdAt: dateOf(s.t) })
    }
  }
  if (chance(0.08) && s.uid != null) {
    step(s, 60)
    const body = pick(COMMENT_BODIES)
    pushE('content_comment_submit', s, { pageId: 'content_detail', props: { content_id: contentId, comment_length: body.length, has_image: false } })
    commentCnt.set(contentId, (commentCnt.get(contentId) ?? 0) + 1)
    comments.push({ contentId, userId: s.uid, body, createdAt: dateOf(s.t) })
  }
  if (chance(0.08)) {
    step(s, 45)
    pushE('content_share', s, { pageId: 'content_detail', props: { content_id: contentId, channel: pick(['link', 'wechat']), result: 'success' } })
    if (chance(0.35)) {
      step(s, 120)
      pushE('content_share_landing', s, { pageId: 'content_detail', props: { content_id: contentId, sharer_id: s.uid, channel: pick(['link', 'wechat']) } })
    }
  }
}

function productFlow(s: Sess, productId: number, fromPage: string, strategy: string): void {
  const p = products[productId - 1]
  pushE('page_view', s, { pageId: 'product_detail', props: { page_name: '商品详情', from_page: fromPage } })
  pushE('product_view', s, { pageId: 'product_detail', props: { product_id: productId, from_page: fromPage, rec_strategy: strategy } })
  if (!s.pdpExposureDone) {
    pushE('experiment_exposure', s, { pageId: 'product_detail', props: { experiment_key: 'pdp_buy_cta', variant: s.exp.pdp_buy_cta, page_id: 'product_detail', bucket_key: 'seed-bucket' } })
    s.pdpExposureDone = true
  }
  const pskus = skusOf(productId)
  pushE('expose_product', s, { pageId: 'product_detail', props: { product_id: productId, position: 0, page_id: 'product_detail', rec_strategy: strategy } })
  step(s, 40)
  const sku = pick(pskus)
  pushE('product_sku_select', s, { pageId: 'product_detail', props: { product_id: productId, sku_id: sku.id } })
  if (chance(0.15)) {
    step(s, 30)
    pushE('product_collect', s, { pageId: 'product_detail', props: { product_id: productId, action: 'collect' } })
  }
  if (chance(0.2)) {
    step(s, 25)
    pushE('product_image_swipe', s, { pageId: 'product_detail', props: { product_id: productId, image_index: ri(1, 3) } })
  }
  const addRate = s.exp.pdp_buy_cta === 'B' ? 0.38 : 0.28
  if (chance(addRate)) {
    step(s, 40)
    const qty = ri(1, 2)
    pushE('add_to_cart', s, { pageId: 'product_detail', props: { product_id: productId, sku_id: sku.id, quantity: qty, price: sku.price, from: 'pdp' } })
    const exist = s.cart.find((l) => l.skuId === sku.id)
    if (exist) exist.qty += qty
    else s.cart.push({ productId, skuId: sku.id, title: p.title, price: sku.price, qty })
  }
  if (chance(0.05)) {
    step(s, 30)
    pushE('product_share', s, { pageId: 'product_detail', props: { product_id: productId, channel: 'link', result: 'success' } })
  }
}

function searchFlow(s: Sess): void {
  pushE('page_view', s, { pageId: 'search', props: { page_name: '搜索', from_page: 'home' } })
  step(s, 40)
  let prevKw = ''
  const searches = ri(1, 2)
  for (let i = 0; i < searches; i++) {
    let kw = pick(SEARCH_KEYWORDS)
    const noRes = chance(0.18)
    if (noRes) kw = pick(NO_RESULT_KEYWORDS)
    if (prevKw && kw !== prevKw && chance(0.6)) {
      pushE('search_reform', s, { pageId: 'search', props: { from_keyword: prevKw, to_keyword: kw } })
      step(s, 25)
    }
    pushE('search_submit', s, { pageId: 'search', props: { keyword: kw, source: pick(['input', 'hot', 'history']) } })
    step(s, 30)
    if (noRes) {
      pushE('search_result_view', s, { pageId: 'search', props: { keyword: kw, result_count: 0, has_result: false } })
      pushE('search_no_result', s, { pageId: 'search', props: { keyword: kw } })
    } else {
      const rc = ri(3, 24)
      pushE('search_result_view', s, { pageId: 'search', props: { keyword: kw, result_count: rc, has_result: true } })
      if (chance(0.4)) {
        step(s, 35)
        const isContent = chance(0.3)
        const rid = isContent ? randomContentId() : randomProductId()
        pushE('search_result_click', s, { pageId: 'search', props: { keyword: kw, result_type: isContent ? 'content' : 'product', result_id: rid, position: ri(0, 5) } })
        if (isContent) contentFlow(s, rid, 'search', 'rec')
        else productFlow(s, rid, 'search', 'rec')
      }
    }
    prevKw = kw
  }
}

function cartFlow(s: Sess): void {
  if (s.cart.length === 0) return
  const itemCount = s.cart.reduce((n, l) => n + l.qty, 0)
  const total = round2(s.cart.reduce((n, l) => n + l.qty * l.price, 0))
  pushE('page_view', s, { pageId: 'cart', props: { page_name: '购物车', from_page: 'home' } })
  pushE('cart_view', s, { pageId: 'cart', props: { item_count: itemCount, total_amount: total } })
  step(s, 35)
  if (chance(0.4)) {
    const line = pick(s.cart)
    const to = ri(1, 3)
    pushE('cart_qty_change', s, { pageId: 'cart', props: { product_id: line.productId, from_qty: line.qty, to_qty: to } })
    line.qty = to
    step(s, 25)
  }
  if (chance(0.3)) {
    const line = pick(s.cart)
    pushE('cart_item_select', s, { pageId: 'cart', props: { product_id: line.productId, selected: true, item_count: itemCount, total_amount: total } })
  }
  if (chance(0.15) && s.cart.length > 1) {
    const line = pick(s.cart)
    pushE('cart_item_delete', s, { pageId: 'cart', props: { product_id: line.productId, quantity: line.qty } })
    s.cart = s.cart.filter((l) => l !== line)
    step(s, 25)
  }
  // 记录最终购物车（业务表 carts/cart_items 用）
  if (s.uid != null) cartsMap.set(s.uid, s.cart.map((l) => ({ ...l })))
  if (!chance(0.65)) return // 购物车放弃：不去结算
  step(s, 40)
  const itemCount2 = s.cart.reduce((n, l) => n + l.qty, 0)
  const total2 = round2(s.cart.reduce((n, l) => n + l.qty * l.price, 0))
  pushE('click_checkout', s, { pageId: 'cart', props: { item_count: itemCount2, total_amount: total2, selected_skus: s.cart.map((l) => l.skuId) } })
  if (s.uid == null) return
  step(s, 45)
  pushE('page_view', s, { pageId: 'checkout', props: { page_name: '结算', from_page: 'cart' } })
  const ucRef = chooseCoupon(s, total2)
  if (ucRef) {
    const c = coupons[ucRef.couponId - 1]
    pushE('coupon_select', s, { pageId: 'checkout', props: { coupon_id: ucRef.couponId, discount: c.discountAmount, action: 'select' } })
    step(s, 25)
  }
  const discount = ucRef ? coupons[ucRef.couponId - 1].discountAmount : 0
  pushE('checkout_view', s, { pageId: 'checkout', props: { item_count: itemCount2, amount: total2, coupon_id: ucRef ? ucRef.couponId : 0 } })
  step(s, 30)
  if (!chance(0.75)) return // 结算页放弃
  pushE('click_submit_order', s, { pageId: 'checkout', props: { item_count: itemCount2, total_amount: total2, coupon_id: ucRef ? ucRef.couponId : 0 } })
  placeOrder(s, ucRef, discount, itemCount2, total2)
}

function chooseCoupon(s: Sess, total: number): UcRef | null {
  if (!s.user) return null
  const avail = s.user.uc.filter((r) => {
    const c = coupons[r.couponId - 1]
    if (!c) return false
    return !r.used && c.threshold <= total && dateOf(c.endAt).getTime() > NOW && dateOf(c.startAt).getTime() <= NOW
  })
  if (avail.length === 0 || !chance(0.4)) return null
  return pick(avail)
}

function placeOrder(s: Sess, ucRef: UcRef | null, discount: number, itemCount: number, total: number): void {
  const user = s.user!
  const id = orderSeq++
  const payAmount = round2(Math.max(total - discount, 0.01))
  const utm = s.utm ?? user.utm
  const address: [string, string] = pick(CITIES)
  const order: any = {
    id,
    orderNo: `SEED${String(id).padStart(6, '0')}`,
    userId: user.id,
    status: 'pending_pay',
    totalAmount: total,
    discountAmount: discount,
    payAmount,
    couponId: ucRef ? ucRef.couponId : null,
    addressSnapshot: { receiver: user.nickname, phone: user.phone, province: address[0], city: address[1], detail: '文三路 100 号' },
    attribution: utm ? { utm_source: utm.source, utm_medium: utm.medium, utm_campaign: utm.campaign } : {},
    expVariants: { ...s.exp },
    createdAt: dateOf(s.t),
    paidAt: null,
    cancelledAt: null,
    refundedAt: null,
    items: s.cart.map((l) => ({ orderId: id, productId: l.productId, skuId: l.skuId, title: l.title, cover: products[l.productId - 1].cover, skuName: l.skuId % 2 === 1 ? '标准款' : '升级款', price: l.price, quantity: l.qty })),
  }
  orders.push(order)
  step(s, 20)
  pushE('order_submit', s, {
    platform: 'server',
    props: { order_id: id, total_amount: payAmount + discount, item_count: itemCount, coupon_id: ucRef ? ucRef.couponId : 0, exp_variant: s.exp.home_layout },
    utm,
  })
  if (ucRef) {
    ucRef.used = true
    const row = ucRef.ucRow as any
    row.status = 'used'
    row.order_id = id
    row.used_at = dateOf(s.t)
  }
  // 用订单号取模保证每类分支都有稳定样本（避免纯随机导致看板某类为空）
  if (id % 7 === 0) return // 下单后未进入支付（pending_pay）
  step(s, 30)
  pushE('page_view', s, { pageId: 'pay', props: { page_name: '收银台', from_page: 'checkout' } })
  pushE('pay_view', s, { pageId: 'pay', props: { order_id: id, amount: payAmount } })
  step(s, 20)
  const channel = pick(['wechat', 'alipay'])
  pushE('click_pay_submit', s, { pageId: 'pay', props: { order_id: id, pay_channel: channel } })
  step(s, 15)
  const payMode = id % 10 === 3 ? 'fail' : id % 12 === 5 ? 'cancel' : 'success'
  if (payMode === 'success') {
    // 支付成功
    order.status = 'paid'
    order.paidAt = dateOf(s.t)
    payments.push({ orderId: id, channel, amount: payAmount, status: 'success', failReason: null, paidAt: dateOf(s.t), createdAt: dateOf(s.t) })
    pushE('pay_success', s, {
      platform: 'server',
      props: { order_id: id, amount: payAmount, pay_channel: channel, ...(ucRef ? { coupon_id: ucRef.couponId } : {}), utm_source: utm?.source ?? '', utm_campaign: utm?.campaign ?? '' },
      utm,
    })
    if (id % 9 === 4 && id % 10 !== 3) {
      // 退款（至少 2 单）
      order.status = 'refunded'
      order.refundedAt = dateOf(s.t)
      const reason = pick(['不想要了', '尺码不合适', '质量问题'])
      step(s, 600)
      pushE('order_refund_apply', s, { pageId: 'order_list', props: { order_id: id, reason, amount: payAmount } })
      pushE('order_refund_success', s, { platform: 'server', props: { order_id: id, amount: payAmount }, utm })
      refunds.push({ orderId: id, userId: user.id, reason, amount: payAmount, status: 'success', createdAt: dateOf(s.t) })
    } else if (id % 3 === 0) {
      // 确认收货完成
      order.status = 'completed'
      step(s, 900)
      pushE('page_view', s, { pageId: 'order_list', props: { page_name: '订单列表', from_page: 'me' } })
      pushE('click_confirm_receipt', s, { pageId: 'order_list', props: { order_id: id } })
      pushE('order_complete', s, { platform: 'server', props: { order_id: id }, utm })
    }
  } else if (payMode === 'fail') {
    const failReason = pick(['payment_failed', 'bank_declined'])
    payments.push({ orderId: id, channel, amount: payAmount, status: 'fail', failReason, paidAt: null, createdAt: dateOf(s.t) })
    pushE('pay_fail', s, { platform: 'server', props: { order_id: id, amount: payAmount, pay_channel: channel, fail_reason: failReason }, utm })
  } else {
    order.status = 'cancelled'
    order.cancelledAt = dateOf(s.t)
    payments.push({ orderId: id, channel, amount: payAmount, status: 'cancel', failReason: null, paidAt: null, createdAt: dateOf(s.t) })
    pushE('pay_cancel', s, { platform: 'server', props: { order_id: id, reason: 'user_cancel' }, utm })
  }
}

function activityFlow(s: Sess, activityId: number): void {
  const act = activities[activityId - 1]
  pushE('act_landing_view', s, { pageId: 'activity_detail', props: { activity_id: activityId, campaign_id: activityId, from_page: 'home' } })
  pushE('page_view', s, { pageId: 'activity_detail', props: { page_name: act.title, from_page: 'home', activity_id: activityId } })
  pushE('act_expose', s, { pageId: 'activity_detail', props: { activity_id: activityId, module: 'coupon_list' } })
  step(s, 40)
  pushE('click_act_enter', s, { pageId: 'home', props: { activity_id: activityId, position: 0 } })
  const actCoupons = coupons.filter((c) => c.activityId === activityId)
  const claims = ri(1, 2)
  for (let i = 0; i < claims && actCoupons.length > 0; i++) {
    const c = pick(actCoupons)
    step(s, 30)
    pushE('click_act_claim', s, { pageId: 'activity_detail', props: { activity_id: activityId, coupon_id: c.id } })
    claimCoupon(s, c, activityId)
  }
  if (chance(0.15)) {
    step(s, 30)
    pushE('click_act_share', s, { pageId: 'activity_detail', props: { activity_id: activityId, channel: pick(['link', 'wechat']) } })
  }
}

function claimCoupon(s: Sess, coupon: any, activityId: number): void {
  const user = s.user
  if (!user) return
  const claimed = couponClaimedCount[coupon.id] ?? 0
  const mine = user.uc.filter((r) => r.couponId === coupon.id).length
  let fail: string | null = null
  if (dateOf(coupon.endAt).getTime() <= NOW) fail = 'expired'
  else if (mine >= coupon.perUserLimit) fail = 'limit'
  else if (claimed >= coupon.totalStock) fail = 'stock'
  if (fail) {
    pushE('coupon_claim_fail', s, { platform: 'server', props: { coupon_id: coupon.id, activity_id: activityId, reason: fail } })
    return
  }
  couponClaimedCount[coupon.id] = claimed + 1
  const row: any = { userId: user.id, couponId: coupon.id, status: 'unused', orderId: null, claimedAt: dateOf(s.t), usedAt: null }
  ucRows.push(row)
  user.uc.push({ couponId: coupon.id, used: false, ucRow: row })
  pushE('coupon_claim_success', s, { platform: 'server', props: { coupon_id: coupon.id, activity_id: activityId, discount: coupon.discountAmount } })
}

function registerFlow(s: Sess, user: UserPlan): void {
  pushE('page_view', s, { pageId: 'register', props: { page_name: '注册', from_page: 'home' }, uid: null })
  pushE('page_register_view', s, { props: { from_page: 'home', utm_source: s.utm?.source ?? '' }, uid: null })
  step(s, 40)
  if (user.inviterId != null) {
    pushE('invite_visit', s, { props: { inviter_id: user.inviterId, landing_page: 'register' }, uid: null })
    step(s, 20)
  }
  pushE('click_register_submit', s, { props: { channel: user.inviterId != null ? 'invite' : 'direct' }, uid: null })
  step(s, 15)
  pushE('register_success', s, { platform: 'server', props: { channel: user.inviterId != null ? 'invite' : 'direct', inviter_id: user.inviterId ?? 0 }, uid: user.id })
  if (user.inviterId != null) {
    pushE('invite_register_success', s, { platform: 'server', props: { inviter_id: user.inviterId }, uid: user.id })
  }
  s.uid = user.id
  loginLogRows.push({ userId: user.id, account: user.phone, anonymousId: s.anon, success: true, city: pick(CITIES)[1], ipHash: `seed-ip-${user.id}`, createdAt: dateOf(s.t) })
  // 新手引导
  step(s, 30)
  pushE('page_guide_view', s, { props: { step_total: 3 } })
  for (let i = 1; i <= user.guideStep; i++) {
    step(s, 45)
    pushE('guide_step_complete', s, { props: { step: GUIDE_STEPS[i - 1], step_index: i, duration_ms: ri(3000, 30000) } })
  }
  if (user.guideStep >= 3) {
    step(s, 10)
    pushE('guide_complete', s, { props: { duration_ms: ri(30000, 120000) } })
  }
}

function loginFlow(s: Sess, user: UserPlan): void {
  pushE('page_view', s, { pageId: 'login', props: { page_name: '登录', from_page: 'me' } })
  pushE('page_login_view', s, { props: { from_page: 'me' } })
  step(s, 30)
  pushE('click_login_submit', s, { props: { method: 'password' } })
  step(s, 10)
  pushE('login_success', s, { platform: 'server', props: { method: 'password', is_new_user: false } })
  loginLogRows.push({ userId: user.id, account: user.phone, anonymousId: s.anon, success: true, city: pick(CITIES)[1], ipHash: `seed-ip-${user.id}`, createdAt: dateOf(s.t) })
}

// ============================================================
// 单个会话编排
// ============================================================
const registeredUsers = new Set<number>()
function runSession(s: Sess, user: UserPlan | null): void {
  if (user && s.day === user.birth && !registeredUsers.has(user.id)) {
    // 注册当天的首个会话（同一用户当天后续会话不再重复注册）
    registeredUsers.add(user.id)
    landingEntryIfNeeded(s, user)
    registerFlow(s, user)
    shopSession(s, false)
    return
  }
  if (user && chance(0.22)) {
    loginFlow(s, user)
  }
  const kind = (() => {
    const r = rnd()
    if (r < 0.45) return 'shop'
    if (r < 0.65) return 'content'
    if (r < 0.85) return 'search'
    return 'activity'
  })()
  landingEntryIfNeeded(s, user)
  if (kind === 'shop') {
    shopSession(s, true)
  } else if (kind === 'content') {
    pushE('page_view', s, { pageId: 'home', props: { page_name: '首页', from_page: 'direct' } })
    step(s, 30)
    if (!s.homeExposureDone) {
      pushE('experiment_exposure', s, { pageId: 'home', props: { experiment_key: 'home_layout', variant: s.exp.home_layout, page_id: 'home', bucket_key: 'seed-bucket' } })
      s.homeExposureDone = true
    }
    contentFlow(s, randomContentId(), 'home', pick(['rec', 'hot']))
    if (chance(0.5)) contentFlow(s, randomContentId(), 'content_detail', 'rec')
    if (chance(0.3) && user) shopSession(s, false)
  } else if (kind === 'search') {
    searchFlow(s)
    if (chance(0.35)) shopSession(s, false)
  } else {
    activityFlow(s, ri(1, activities.length))
    if (chance(0.8) && user) shopSession(s, false)
  }
  if (chance(0.12) && user) {
    pushE('invite_link_copy', s, { pageId: 'me', props: { invite_code: user.inviteCode, channel: 'link' } })
  }
  if (chance(0.08)) {
    pushE('logout', s, { pageId: 'me', props: {} })
  }
}

function landingEntryIfNeeded(s: Sess, user: UserPlan | null): void {
  if (chance(0.35)) {
    const ci = ri(1, CHANNELS.length)
    const ch = CHANNELS[ci - 1]
    landingEntry(s, { source: ch.source, medium: ch.medium, campaign: ch.campaign }, ci, ci)
  } else if (user?.utm && chance(0.3)) {
    // 部分自然流量也带上用户历史归因 utm（模拟带参进入）
    s.utm = user.utm
  }
}

function shopSession(s: Sess, fullFlow: boolean): void {
  if (fullFlow) homePage(s, s.utm ? 'landing' : 'direct')
  else pushE('page_view', s, { pageId: 'home', props: { page_name: '首页', from_page: 'direct' } })
  step(s, 25)
  cartFlow(s)
  if (chance(0.5)) {
    pushE('page_leave', s, { pageId: 'home', props: { page_id: 'home', duration_ms: ri(15000, 180000), max_scroll_pct: ri(30, 100) } })
  }
}

// ============================================================
// 主流程
// ============================================================
async function main(): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, { logger: ['error', 'warn'] })
  const dataSource = app.get(DataSource)
  console.log('[seed] 应用上下文已创建')

  // 1. 清空所有表（无外键，顺序任意）
  await dataSource.query('SET FOREIGN_KEY_CHECKS=0')
  for (const entity of ALL_ENTITIES) {
    const table = dataSource.getMetadata(entity).tableName
    await dataSource.query(`DELETE FROM \`${table}\``)
  }
  await dataSource.query('SET FOREIGN_KEY_CHECKS=1')
  console.log('[seed] 已清空全部表')

  const qbInsert = async (target: any, rows: any[]): Promise<void> => {
    for (let i = 0; i < rows.length; i += 500) {
      // TypeORM 批量插入会回写行对象的自增主键，传浅拷贝避免污染 seed 内存中的 id 引用
      await dataSource
        .createQueryBuilder()
        .insert()
        .into(target)
        .values(rows.slice(i, i + 500).map((r) => ({ ...r })))
        .execute()
    }
  }

  // 2. 用户 + 地址 + 管理员
  const pwdHash = hashSync('123456', 10)
  const adminHash = hashSync('admin123', 10)
  for (let i = 1; i <= 20; i++) {
    const birth = Math.min(13, Math.floor((i - 1) * 0.7)) // 14 天每天都有新用户
    const chIdx = ((i - 1) % 5) + 1
    const ch = CHANNELS[chIdx - 1]
    const phone = phoneOf(i)
    users.push({
      id: i,
      phone,
      nickname: NICKNAMES[i - 1],
      inviteCode: `INV${String(100 + i)}`,
      inviterId: i > 5 && i % 2 === 0 ? i - 5 : null,
      birth,
      guideStep: i % 4, // 固定分布：25% 完成全部引导，保证引导漏斗各步都有样本
      utm: { source: ch.source, medium: ch.medium, campaign: ch.campaign },
      anon: `seed-anon-u${i}-1`,
      dev: makeDevice(),
      exp: { home_layout: chance(0.5) ? 'A' : 'B', pdp_buy_cta: chance(0.5) ? 'A' : 'B' },
      uc: [],
    })
  }
  const userRows = users.map((u) => ({
    id: u.id,
    phone: phoneOf(u.id),
    nickname: u.nickname,
    passwordHash: pwdHash,
    inviteCode: u.inviteCode,
    inviterId: u.inviterId,
    guideStep: u.guideStep,
    createdAt: dateOf(dayStart(u.birth) + 9 * 3600000),
  }))
  await qbInsert(User, userRows)
  await qbInsert(
    Address,
    users.map((u) => {
      const c = pick(CITIES)
      return { userId: u.id, receiver: u.nickname, phone: phoneOf(u.id), province: c[0], city: c[1], detail: '文三路 100 号', isDefault: true }
    })
  )
  await qbInsert(AdminUser, [{ username: 'admin', passwordHash: adminHash, nickname: '运营小助手', role: 'operator', guideCompleted: false, guideStartedAt: null, createdAt: dateOf(NOW - 20 * 86400000) }])
  console.log('[seed] 用户/地址/管理员完成')

  // 3. 分类 / 商品 / SKU
  await qbInsert(Category, CATEGORY_NAMES.map((name, i) => ({ id: i + 1, name, sort: i })))
  for (let ci = 1; ci <= 5; ci++) {
    for (let j = 1; j <= 10; j++) {
      const id = (ci - 1) * 10 + j
      const title = PRODUCT_TITLES[ci - 1][j - 1]
      const price = round2(rf(9.9, 599))
      products.push({ id, title, categoryId: ci, price, originalPrice: round2(price * rf(1.1, 1.4)), cover: svgUri((id * 37) % 360, title.slice(0, 6)), images: [svgUri((id * 53) % 360, title.slice(0, 6))], detail: `${title}。${PRODUCT_DETAIL_SENTENCE}${PRODUCT_DETAIL_SENTENCE}`, status: 'on' })
      skus.push({ id: (id - 1) * 2 + 1, productId: id, name: '标准款', price, stock: ri(80, 500), attrs: { 规格: '标准款' } })
      skus.push({ id: (id - 1) * 2 + 2, productId: id, name: '升级款', price: round2(price + 20), stock: ri(80, 500), attrs: { 规格: '升级款' } })
    }
  }
  await qbInsert(Product, products)
  await qbInsert(ProductSku, skus)
  console.log('[seed] 商品/SKU 完成')

  // 4. 内容 20（14 文章 + 6 视频）
  const paragraphs = '这篇内容我们从真实使用场景出发，逐一拆解关键细节。' +
    '首先看核心体验：上手几乎没有门槛，第一次使用就能顺利完成主要流程，反馈及时，不会让人迷惑。' +
    '其次是细节打磨：包装、做工与配色都在线，日常摆放和携带都不尴尬，细节处能看到用心。' +
    '再说性价比：同价位里它的表现属于第一梯队，如果遇到活动价，闭眼入也不亏。' +
    '当然也有小遗憾：个别场景下还有优化空间，但不影响整体推荐结论。' +
    '最后总结：如果你正在犹豫，这篇可以当作参考；已经入手的朋友，欢迎在评论区交流你的用法。'
  for (let i = 1; i <= 20; i++) {
    const isVideo = i > 14
    const title = isVideo ? CONTENT_TITLES_VIDEO[i - 15] : CONTENT_TITLES_ARTICLE[i - 1]
    contents.push({
      id: i,
      title,
      type: isVideo ? 'video' : 'article',
      cover: svgUri((i * 67) % 360, title.slice(0, 6)),
      videoUrl: isVideo ? 'https://media.w3.org/2010/05/sintel/trailer.mp4' : null,
      body: isVideo ? `本期视频带你实测：${title}。完整演示 + 真实体验，看到最后有结论。` : `${title}\n\n${paragraphs}\n\n${paragraphs}`,
      authorName: AUTHOR_NAMES[(i - 1) % AUTHOR_NAMES.length],
      likeCount: 0,
      collectCount: 0,
      commentCount: 0,
      status: 'on',
      createdAt: dateOf(NOW - ri(15, 30) * 86400000),
    })
  }
  await qbInsert(Content, contents)
  console.log('[seed] 内容完成')

  // 5. Banner / 活动 / 优惠券 / 渠道 / 落地页 / 实验
  await qbInsert(Banner, [
    { id: 1, title: '新品首发｜冷萃咖啡液', image: svgUri(20, 'Banner 1'), targetType: 'product', targetId: 1, position: 0, sort: 0, status: 'on' },
    { id: 2, title: '新春领券中心开启', image: svgUri(200, 'Banner 2'), targetType: 'activity', targetId: 1, position: 1, sort: 1, status: 'on' },
    { id: 3, title: '热销种草｜咖啡测评', image: svgUri(120, 'Banner 3'), targetType: 'content', targetId: 1, position: 2, sort: 2, status: 'on' },
    { id: 4, title: '春日焕新主题活动', image: svgUri(300, 'Banner 4'), targetType: 'landing', targetId: 1, position: 3, sort: 3, status: 'on' },
  ])
  for (let i = 1; i <= 5; i++) {
    activities.push({
      id: i,
      title: ACTIVITY_DEFS[i - 1].title,
      type: ACTIVITY_DEFS[i - 1].type,
      cover: svgUri((i * 40) % 360, ACTIVITY_DEFS[i - 1].title.slice(0, 5)),
      description: '精选好物限时优惠，领券下单更划算。',
      startAt: dateOf(NOW - ri(3, 10) * 86400000),
      endAt: dateOf(NOW + 7 * 86400000),
      status: 'on',
      createdAt: dateOf(NOW - ri(5, 15) * 86400000),
    })
  }
  await qbInsert(Activity, activities)
  // 10 张券：1-4→活动1，5-6→活动2，7-8→活动3，9→活动4，10→活动5（已过期）
  const couponDefs = [
    { discount: 10, threshold: 99, stock: 300, limit: 2 },
    { discount: 20, threshold: 199, stock: 200, limit: 2 },
    { discount: 5, threshold: 0, stock: 500, limit: 2 },
    { discount: 30, threshold: 299, stock: 100, limit: 2 },
    { discount: 15, threshold: 99, stock: 2, limit: 1 }, // 制造 stock 失败
    { discount: 25, threshold: 199, stock: 150, limit: 2 },
    { discount: 10, threshold: 59, stock: 400, limit: 1 }, // 制造 limit 失败
    { discount: 40, threshold: 399, stock: 80, limit: 2 },
    { discount: 8, threshold: 39, stock: 250, limit: 2 },
    { discount: 50, threshold: 199, stock: 60, limit: 1 }, // 已过期
  ]
  const actOfCoupon = [1, 1, 1, 1, 2, 2, 3, 3, 4, 5]
  for (let i = 1; i <= 10; i++) {
    const d = couponDefs[i - 1]
    coupons.push({
      id: i,
      title: `满${d.threshold > 0 ? d.threshold : '无门槛'}减${d.discount}券`,
      activityId: actOfCoupon[i - 1],
      discountAmount: d.discount,
      threshold: d.threshold,
      totalStock: d.stock,
      perUserLimit: d.limit,
      startAt: dateOf(NOW - 10 * 86400000),
      endAt: i === 10 ? dateOf(NOW - 2 * 86400000) : dateOf(NOW + 7 * 86400000),
      createdAt: dateOf(NOW - 10 * 86400000),
    })
  }
  await qbInsert(Coupon, coupons)
  for (let i = 1; i <= 5; i++) {
    const ch = CHANNELS[i - 1]
    await qbInsert(LandingPage, [{
      id: i,
      slug: ch.slug,
      title: `${ch.campaign.replace('_', ' ')} 专场`,
      subtitle: '限时优惠，点击立达',
      ctaText: pick(['立即抢购', '马上去逛', '领取福利']),
      targetType: i === 5 ? 'home' : 'activity',
      targetId: i === 5 ? 0 : i,
      campaignId: i,
      payload: {},
    }])
    await qbInsert(Campaign, [{
      id: i,
      name: `${ch.source}-${ch.campaign}`,
      utmSource: ch.source,
      utmMedium: ch.medium,
      utmCampaign: ch.campaign,
      cost: ch.cost,
      landingId: i,
      startedAt: dateOf(NOW - 14 * 86400000),
      endedAt: null,
    }])
  }
  await qbInsert(Experiment, [
    { id: 1, experimentKey: 'home_layout', name: '首页布局实验', status: 'on', trafficPct: 100, variants: [{ key: 'A', label: '单列大卡', payload: { columns: 1 } }, { key: 'B', label: '双列瀑布流', payload: { columns: 2 } }], metrics: null, updatedAt: dateOf(NOW - 14 * 86400000) },
    { id: 2, experimentKey: 'pdp_buy_cta', name: '详情页按钮文案实验', status: 'on', trafficPct: 100, variants: [{ key: 'A', label: '加入购物车', payload: { text: '加入购物车' } }, { key: 'B', label: '立即抢购', payload: { text: '立即抢购' } }], metrics: null, updatedAt: dateOf(NOW - 14 * 86400000) },
  ])
  console.log('[seed] 活动/券/渠道/实验完成')

  // 6. 过去 14 天行为事件
  for (let day = 0; day < 14; day++) {
    const isToday = day === 13
    const sessionFactor = isToday ? 0.5 : 1
    // 已注册用户
    const eligible = users.filter((u) => u.birth <= day)
    const activeCount = Math.min(eligible.length, ri(10, 17))
    const shuffled = eligible.slice().sort(() => rnd() - 0.5).slice(0, activeCount)
    for (const u of shuffled) {
      let n = (1 + ri(0, 2)) * sessionFactor
      n = Math.max(1, Math.round(n))
      for (let k = 1; k <= n; k++) {
        const s = makeSess(day, `seed-sess-${day}-${u.id}-${k}`, u.anon, u)
        runSession(s, u)
      }
    }
    // 当天新注册用户必须产生首日会话（保证每天都有新增 cohort）
    for (const u of users.filter((x) => x.birth === day)) {
      if (!shuffled.includes(u)) {
        const s = makeSess(day, `seed-sess-${day}-${u.id}-0`, u.anon, u)
        runSession(s, u)
      }
    }
    // 未注册用户的匿名浏览（贡献 UV）
    for (const u of users.filter((x) => x.birth > day)) {
      if (chance(0.3)) {
        const s = makeSess(day, `seed-sess-${day}-anon-${u.id}`, u.anon, u, true)
        shopSession(s, true)
      }
    }
    // 纯访客会话
    const guestCount = ri(2, 4)
    for (let g = 1; g <= guestCount; g++) {
      const s = makeSess(day, `seed-sess-${day}-guest-${g}`, `seed-anon-guest-${day}-${g}`, null, true)
      if (chance(0.4)) searchFlow(s)
      else {
        shopSession(s, true)
        if (chance(0.4)) contentFlow(s, randomContentId(), 'home', 'hot')
      }
    }
    // 每日性能/错误事件（少量）
    const perfCount = ri(20, 35)
    for (let i = 0; i < perfCount; i++) {
      const t = mkTime(day, ri(480, 1380))
      const dev = makeDevice()
      const ps: any = { day, sid: `seed-sess-${day}-perf-${i}`, anon: `seed-anon-perf-${(i % 8) + 1}`, dev, uid: null, user: null, utm: null, exp: { home_layout: 'A' }, t, cart: [], homeExposureDone: true, pdpExposureDone: true }
      const kind = ri(1, 8)
      if (kind <= 3) {
        const pageId = pick(PERF_PAGES)
        pushE('perf_page_load', ps, { pageId, props: { page_id: pageId, fp: ri(300, 1200), fcp: ri(500, 1800), lcp: ri(1200, 4000), dom_ready: ri(800, 2500), load_time: ri(1000, 5000), white_screen: false, is_slow: chance(0.2) } })
      } else if (kind <= 5) {
        pushE('perf_api', ps, { props: { url_path: pick(API_PATHS), method: pick(['GET', 'GET', 'POST']), status: chance(0.92) ? 200 : 500, duration_ms: ri(50, 1800), success: chance(0.92), span: 'home' } })
      } else if (kind === 6) {
        pushE('perf_long_task', ps, { pageId: pick(PERF_PAGES), props: { page_id: pick(PERF_PAGES), duration_ms: ri(60, 800), count: ri(1, 5) } })
      } else if (kind === 7) {
        pushE('perf_route_change', ps, { props: { from_page: pick(PERF_PAGES), to_page: pick(PERF_PAGES), duration_ms: ri(200, 2000) } })
      } else {
        pushE(chance(0.7) ? 'error_js' : 'error_resource', ps, {
          pageId: pick(PERF_PAGES),
          props: chance(0.7)
            ? { message: pick(['Cannot read properties of undefined (reading id)', 'Unhandled promise rejection: timeout', 'Unexpected token in JSON']), error_type: 'js', stack_hash: pick(['seed-hash-1', 'seed-hash-2', 'seed-hash-3']), page_id: pick(PERF_PAGES), source: 'window' }
            : { url_path: '/static/js/chunk.js', resource_type: 'script', tag: 'script' },
        })
      }
      if (chance(0.15)) pushE('perf_resource_slow', ps, { props: { resource_type: 'image', name: '/img/banner.jpg', duration_ms: ri(2100, 6000) } })
    }
  }

  // 7. 固定场景：领券失败三类 / 登录失败与风控 / order_burst / admin
  scenarioFailures()
  scenarioRiskAndAdmin()

  console.log('[seed] 业务数据生成完成')

  // 8. 落库业务历史数据
  await qbInsert(Order, orders)
  await qbInsert(OrderItem, orders.flatMap((o) => o.items))
  await qbInsert(Payment, payments)
  await qbInsert(Refund, refunds)
  await qbInsert(UserCoupon, ucRows)
  await qbInsert(Comment, comments)
  // 内容互动行去重（content_id+user_id 唯一索引）
  const seenLike = new Set<string>()
  const likeRows = likes.filter((r) => {
    const k = `${r.contentId}-${r.userId}`
    if (seenLike.has(k)) return false
    seenLike.add(k)
    return true
  })
  const seenCollect = new Set<string>()
  const collectRows = collects.filter((r) => {
    const k = `${r.contentId}-${r.userId}`
    if (seenCollect.has(k)) return false
    seenCollect.add(k)
    return true
  })
  await qbInsert(ContentLike, likeRows)
  await qbInsert(ContentCollect, collectRows)
  await qbInsert(RiskRecord, riskRows)
  await qbInsert(LoginLog, loginLogRows)
  // 购物车
  const cartRows: any[] = []
  const cartItemRows: any[] = []
  let cartId = 1
  for (const [uid, lines] of cartsMap) {
    if (lines.length === 0) continue
    cartRows.push({ id: cartId, userId: uid })
    for (const l of lines) cartItemRows.push({ cartId, productId: l.productId, skuId: l.skuId, quantity: l.qty, selected: true })
    cartId++
  }
  await qbInsert(Cart, cartRows)
  await qbInsert(CartItem, cartItemRows)

  // 内容互动计数与事件对齐
  for (const c of contents) {
    await dataSource.query(`UPDATE contents SET like_count = ?, collect_count = ?, comment_count = ? WHERE id = ?`, [
      likeCnt.get(c.id) ?? 0,
      collectCnt.get(c.id) ?? 0,
      commentCnt.get(c.id) ?? 0,
      c.id,
    ])
  }
  console.log(`[seed] 业务数据落库完成：订单 ${orders.length}，支付 ${payments.length}，退款 ${refunds.length}，用户券 ${ucRows.length}`)

  await app.close()

  // 9. 摘要
  console.log('===== seed 摘要 =====')
  console.log(`订单: ${orders.length}（paid/completed/refunded: ${orders.filter((o) => o.status !== 'pending_pay' && o.status !== 'cancelled').length}）`)
  console.log('seed 完成')
}

// ============================================================
// 固定场景：领券失败三原因 / 登录失败 / 风控 / admin
// ============================================================
function scenarioFailures(): void {
  // stock 失败：券 5（库存 2 已被随机消耗或直接耗尽）
  {
    const day = 8
    const u = users[2]
    const s = makeSess(day, `seed-sess-${day}-scenario-stock`, u.anon, u)
    pushE('page_view', s, { pageId: 'activity_detail', props: { page_name: '活动', from_page: 'home' } })
    pushE('click_act_claim', s, { props: { activity_id: 2, coupon_id: 5 } })
    pushE('coupon_claim_fail', s, { platform: 'server', props: { coupon_id: 5, activity_id: 2, reason: 'stock' } })
  }
  // limit 失败：券 7 每人限 1，同一用户第二次领取
  {
    const day = 9
    const u = users[4]
    const s = makeSess(day, `seed-sess-${day}-scenario-limit`, u.anon, u)
    pushE('click_act_claim', s, { pageId: 'activity_detail', props: { activity_id: 3, coupon_id: 7 } })
    pushE('coupon_claim_fail', s, { platform: 'server', props: { coupon_id: 7, activity_id: 3, reason: 'limit' } })
  }
  // expired 失败：券 10 已过期
  {
    const day = 10
    const u = users[6]
    const s = makeSess(day, `seed-sess-${day}-scenario-expired`, u.anon, u)
    pushE('page_view', s, { pageId: 'activity_detail', props: { page_name: '活动', from_page: 'home' } })
    pushE('click_act_claim', s, { props: { activity_id: 5, coupon_id: 10 } })
    pushE('coupon_claim_fail', s, { platform: 'server', props: { coupon_id: 10, activity_id: 5, reason: 'expired' } })
  }
}

function scenarioRiskAndAdmin(): void {
  const mk = (day: number, suffix: string, uid: number | null, anon: string): any => ({
    day, sid: `seed-sess-${day}-${suffix}`, anon, dev: makeDevice(), uid, user: null, utm: null, exp: {}, t: mkTime(day, ri(600, 1300)), cart: [], homeExposureDone: true, pdpExposureDone: true,
  })
  // 登录爆破：连续 5 次失败 + risk_hit
  {
    const u = users[1]
    const s = mk(6, 'brute', u.id, u.anon)
    for (let i = 0; i < 5; i++) {
      pushE('login_fail', s, { platform: 'server', props: { method: 'password', reason: 'bad_credentials' } })
      loginLogRows.push({ userId: u.id, account: u.phone, anonymousId: s.anon, success: false, city: pick(CITIES)[1], ipHash: 'seed-ip-bf', createdAt: dateOf(s.t) })
      s.t += 60000
    }
    pushE('risk_hit', s, { platform: 'server', props: { rule_code: 'login_brute_force', risk_level: 'mid', scene: 'login', detail: '{}', user_id: u.id, anonymous_id: s.anon } })
    riskRows.push({ ruleCode: 'login_brute_force', riskLevel: 'mid', scene: 'login', userId: u.id, anonymousId: s.anon, detail: { fails: 5 }, status: 'pending', createdAt: dateOf(s.t), handledAt: null, handledBy: null })
  }
  // 异地登录
  {
    const u = users[3]
    const s = mk(8, 'region', u.id, u.anon)
    pushE('login_success', s, { platform: 'server', props: { method: 'password', is_new_user: false } })
    pushE('risk_hit', s, { platform: 'server', props: { rule_code: 'abnormal_region_login', risk_level: 'low', scene: 'login', detail: '{}', user_id: u.id, anonymous_id: s.anon } })
    riskRows.push({ ruleCode: 'abnormal_region_login', riskLevel: 'low', scene: 'login', userId: u.id, anonymousId: s.anon, detail: { cities: ['北京', '广州'] }, status: 'pending', createdAt: dateOf(s.t), handledAt: null, handledBy: null })
  }
  // 券滥用 + 订单爆发
  {
    const s = mk(9, 'coupon-abuse', users[5].id, users[5].anon)
    pushE('risk_hit', s, { platform: 'server', props: { rule_code: 'coupon_abuse', risk_level: 'mid', scene: 'coupon_claim', detail: '{}', user_id: users[5].id, anonymous_id: s.anon } })
    riskRows.push({ ruleCode: 'coupon_abuse', riskLevel: 'mid', scene: 'coupon_claim', userId: users[5].id, anonymousId: s.anon, detail: { claims: 5 }, status: 'pending', createdAt: dateOf(s.t), handledAt: null, handledBy: null })
  }
  {
    const s = mk(10, 'order-burst', users[7].id, users[7].anon)
    pushE('order_submit_fail', s, { platform: 'server', props: { reason: 'risk_blocked', product_id: randomProductId() } })
    pushE('risk_hit', s, { platform: 'server', props: { rule_code: 'order_burst', risk_level: 'high', scene: 'order', detail: '{}', user_id: users[7].id, anonymous_id: s.anon } })
    riskRows.push({ ruleCode: 'order_burst', riskLevel: 'high', scene: 'order', userId: users[7].id, anonymousId: s.anon, detail: { ordersPerMin: 3 }, status: 'pending', createdAt: dateOf(s.t), handledAt: null, handledBy: null })
  }
  // 再补几条登录日志（成功/失败混合）
  for (let i = 0; i < 12; i++) {
    const u = pick(users)
    const ok = chance(0.8)
    loginLogRows.push({ userId: u.id, account: u.phone, anonymousId: u.anon, success: ok, city: pick(CITIES)[1], ipHash: `seed-ip-${u.id}`, createdAt: dateOf(mkTime(ri(0, 12), ri(480, 1320))) })
  }
  // admin 事件（方案 A 运营后台留存：登录、引导、功能采纳、导出、风控处理）
  for (const day of [3, 7, 11]) {
    const s = mk(day, 'admin', 1, 'seed-admin-device')
    s.dev = { deviceType: 'desktop', os: 'Windows', browser: 'Chrome', screen: '1920x1080', network: 'wifi' }
    pushE('admin_login_success', s, { platform: 'admin', pageId: 'login', props: { role: 'operator' } })
    step(s, 20)
    pushE('admin_guide_view', s, { platform: 'admin', pageId: 'dashboard', props: { step_total: 3 } })
    const guideDone = day !== 11 // 前两天完成全部引导，第 11 天停在引导中
    if (guideDone) {
      step(s, 30)
      pushE('admin_guide_step_complete', s, { platform: 'admin', pageId: 'products', props: { step: 'create_product', step_index: 1 } })
      step(s, 30)
      pushE('admin_guide_step_complete', s, { platform: 'admin', pageId: 'activities', props: { step: 'create_activity', step_index: 2 } })
      step(s, 30)
      pushE('admin_guide_step_complete', s, { platform: 'admin', pageId: 'realtime', props: { step: 'view_dashboard', step_index: 3 } })
      step(s, 20)
      pushE('admin_guide_complete', s, { platform: 'admin', pageId: 'dashboard', props: { duration_ms: ri(40000, 180000) } })
    }
    const features = day === 3
      ? ['product_create', 'activity_create', 'coupon_create', 'report_export']
      : day === 7
        ? ['product_edit', 'experiment_toggle', 'risk_handle', 'report_export']
        : ['event_dict', 'report_export']
    for (const f of features) {
      step(s, 20)
      pushE('admin_feature_use', s, { platform: 'admin', pageId: 'admin', props: { feature: f } })
    }
    step(s, 15)
    pushE('admin_report_export', s, { platform: 'admin', pageId: 'reports', props: { report_type: 'overview', row_count: ri(100, 5000), date_range_days: 7 } })
    if (day === 7) {
      pushE('admin_risk_handle', s, { platform: 'admin', pageId: 'risks', props: { risk_id: 1, result: 'pass', rule_code: 'login_brute_force' } })
    }
  }
  // 数据质量演示：未知事件、缺失属性样本、SDK 上报失败（真实埋点同样会落库并体现在数据质量看板）
  for (const day of [2, 5, 9, 12]) {
    const s = mk(day, 'quality', 1, 'seed-admin-device')
    pushE('legacy_custom_click', s, { pageId: 'home', props: { legacy: true } })
    pushE('search_submit', s, { pageId: 'search', props: { source: 'input' } })
    pushE('sdk_report_fail', s, { pageId: 'home', props: { fail_count: 1, last_error: 'timeout', retry_total: 3 } })
  }
}

main().catch((err) => {
  console.error('[seed] 失败：', err)
  process.exit(1)
})
