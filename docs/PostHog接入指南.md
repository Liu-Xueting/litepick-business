# PostHog 接入指南（业务代码埋点挂载点）

> 本项目的业务代码已移除所有自研埋点。本文档给出接入 PostHog（`posthog-js` + `posthog-node`）的推荐方式，以及原来自研埋点事件在现有业务代码中的对应挂载位置。事件名保持原 `snake_case` 命名，方便与 `D:\projects\test_maidian` 的事件字典一一对应。

## 1. 安装与配置

```bash
pnpm --filter @litepick/web add posthog-js
pnpm --filter @litepick/server add posthog-node
```

`apps/server/.env` 增加（服务端事件可选）：

```env
POSTHOG_API_KEY=phc_xxx
POSTHOG_HOST=https://us.i.posthog.com
```

`apps/web/.env.local` 增加：

```env
VITE_POSTHOG_KEY=phc_xxx
VITE_POSTHOG_HOST=https://us.i.posthog.com
```

## 2. 前端初始化（`posthog-js`）

新建 `apps/web/src/plugins/posthog.ts`：

```ts
import posthog from 'posthog-js'

let inited = false
export function initPostHog(): void {
  const key = import.meta.env.VITE_POSTHOG_KEY
  if (!key || inited) return
  posthog.init(key, {
    api_host: import.meta.env.VITE_POSTHOG_HOST || 'https://us.i.posthog.com',
    capture_pageview: false, // 由路由守卫手动上报，便于绑定 page_id
    capture_pageleave: true,
    person_profiles: 'identified_only',
    autocapture: false, // 需要元素自动点击时可改为 true
  })
  inited = true
}
export function identifyUser(userId: number, props?: Record<string, unknown>): void {
  if (inited) posthog.identify(String(userId), props)
}
export function resetUser(): void {
  if (inited) posthog.reset()
}
export function capture(event: string, props?: Record<string, unknown>): void {
  if (inited) posthog.capture(event, props)
}
```

在 `apps/web/src/main.ts` 挂载前调用 `initPostHog()`；在 `apps/web/src/router/index.ts` 的 `afterEach` 中上报页面：

```ts
import { capture } from '@/plugins/posthog'

router.afterEach((to, from) => {
  capture('$pageview', {
    page_id: String(to.name || to.path),
    page_name: String(to.meta.title ?? ''),
    from_page: from.name ? String(from.name) : '',
    $current_url: window.location.href,
  })
})
```

- 登录/注册成功（`stores/user.ts` 的 `setAuth`、`LoginPage.vue`、`RegisterPage.vue`）：`identifyUser(user.id, { nickname: user.nickname, invite_code: user.inviteCode })`，并 `posthog.register({ platform: 'web' })`。
- 退出登录（`stores/user.ts` 的 `logout`）：`resetUser()`。
- 运营后台（`stores/admin.ts` 的 `login`）：`posthog.register({ platform: 'admin' })` 并 `identifyUser(admin.id, { role: 'operator' })`；返回 C 端时恢复 `platform: 'web'`。
- 实验分流：`stores/experiment.ts` 已去掉 SDK，使用 `getClientId()` 本地哈希分流。接入 PostHog 后可改用 Feature Flags：`posthog.getFeatureFlag('home_layout')`；或保留本地分流并在 `HomePage.vue` / `ProductDetail.vue` 命中分组时调用 `capture('experiment_exposure', { experiment_key, variant, page_id })`。

## 3. 前端事件挂载位置

> 原代码中所有 `tracker.track(...)` 已删除，按文件与函数位置加回 `capture(event, props)` 即可。

| 事件 | 触发时机 | 推荐挂载位置 |
|---|---|---|
| `page_view` / `page_leave` | 路由切换 / 离开 | `router.afterEach`（可用 `$pageview`/`$pageleave` 代替，见上） |
| `banner_expose` / `banner_click` | 首页 Banner 曝光/点击 | `components/BannerCard.vue`（曝光可用 `posthog.onFeatureFlags` 外的 IntersectionObserver 或直接点击上报） |
| `expose_feed_item` / `click_feed_item` | 首页信息流卡片曝光/点击 | `components/FeedCard.vue` 的 `onClick` 与曝光观察 |
| `expose_product` / `click_product_card` | 商品卡曝光/点击 | `components/ProductCardView.vue` |
| `click_category_tab` / `feed_load_more` | 首页分类 / 加载更多 | `pages/HomePage.vue` 对应处理函数 |
| `search_submit` | 提交搜索 | `pages/SearchPage.vue` 的搜索提交函数（含 keyword、source） |
| `search_result_click` | 点击搜索结果 | `pages/SearchPage.vue` 跳转前（keyword、result_type、result_id、position） |
| `search_no_result` | 结果数为 0 | `pages/SearchPage.vue` 结果加载后 |
| `search_reform` | 同会话改词 | `pages/SearchPage.vue` 提交新关键词时对比上一次关键词（from_keyword、to_keyword） |
| `product_view` / `product_sku_select` / `product_image_swipe` | 商品详情浏览、选 SKU、切图 | `pages/ProductDetail.vue` 的 `onMounted`、`onSelectSku`、`onSelectImage` |
| `product_collect` / `product_share` | 商品收藏/分享 | `pages/ProductDetail.vue` 的 `onCollect` / `onShare`（接口成功后上报，`product_id`、`action`、`channel`） |
| `add_to_cart` | 加购成功 | `pages/ProductDetail.vue` 的 `onAddToCart` 成功分支（product_id、sku_id、quantity、price、from） |
| `cart_view` / `cart_qty_change` / `cart_item_select` / `cart_item_delete` / `click_checkout` | 购物车操作 | `pages/CartPage.vue` 对应处理函数与 `onMounted` |
| `checkout_view` / `coupon_select` / `click_submit_order` | 结算页浏览/选券/提交订单 | `pages/CheckoutPage.vue` 的 `onMounted` / `onCouponChange` / `onSubmit` |
| `pay_view` / `click_pay_submit` | 支付页浏览/点击支付 | `pages/PayPage.vue` |
| `click_confirm_receipt` / `order_refund_apply` | 确认收货/申请退款 | `pages/OrderList.vue`、`pages/OrderDetail.vue` |
| `content_view` / `content_read_progress` / `content_play_*` | 内容详情/进度/视频播放 | `pages/ContentDetail.vue` |
| `content_like` / `content_collect` / `content_comment_submit` / `content_share` | 内容互动 | `pages/ContentDetail.vue` 对应 API 成功回调 |
| `act_landing_view` / `act_expose` / `click_act_claim` / `click_act_share` | 活动页 | `pages/ActivityDetail.vue`、`pages/CouponCenter.vue` |
| `click_landing_cta` | 落地页 CTA | `pages/LandingPage.vue` 的 `onCta`（UTM 参数可读 `posthog.get_property('utm_source')` 或 URL query） |
| `page_login_view` / `click_login_submit` / `page_register_view` / `click_register_submit` | 登录/注册 | `pages/LoginPage.vue`、`pages/RegisterPage.vue` |
| `invite_link_copy` / `invite_visit` | 邀请链接复制/访问 | `pages/InvitePage.vue`、`pages/RegisterPage.vue`（读取 `ref` 时） |
| `page_guide_view` / `guide_step_complete` / `guide_complete` | 新手引导 | `pages/GuidePage.vue` 对应步骤完成时 |
| `experiment_exposure` | 实验曝光 | `pages/HomePage.vue`（home_layout）、`pages/ProductDetail.vue`（pdp_buy_cta）渲染后 |
| `logout` | 退出登录 | `stores/user.ts` 的 `logout` |
| `click_subscribe` / `subscribe_success` | 消息订阅开关 | `pages/MePage.vue`（如保留订阅开关） |
| `admin_*` 运营后台事件 | 见下方服务端/后台表 | `pages/admin/*.vue` 对应成功回调；或直接用 PostHog Autocapture/Pageview |

## 4. 服务端事件（`posthog-node`，结果类事件以服务端为准）

新建 `apps/server/src/modules/posthog/posthog.service.ts`（示例）：

```ts
import { Injectable } from '@nestjs/common'
import { PostHog } from 'posthog-node'

@Injectable()
export class PosthogService {
  private client: PostHog | null = null
  constructor() {
    const key = process.env.POSTHOG_API_KEY
    if (key) this.client = new PostHog(key, { host: process.env.POSTHOG_HOST || 'https://us.i.posthog.com' })
  }
  capture(distinctId: string, event: string, properties: Record<string, unknown> = {}): void {
    this.client?.capture({ distinctId, event, properties })
  }
  async flush(): Promise<void> {
    await this.client?.shutdown()
  }
}
```

推荐在业务成功分支调用（按现有文件/函数）：

| 事件 | 挂载位置（文件 → 函数） | 关键属性 |
|---|---|---|
| `register_success` / `invite_register_success` | `modules/auth/auth.controller.ts` 注册成功处 | channel、inviter_id、anonymousId（utm 信息在 `attribution` 表） |
| `login_success` / `login_fail` | `modules/auth/auth.controller.ts` 登录成功/失败处 | method、reason |
| `order_submit` / `order_submit_fail` | `modules/orders/orders.service.ts` `createOrder` 成功/失败/风控拦截分支 | order_id、total_amount、item_count、coupon_id、exp_variant |
| `pay_success` / `pay_fail` / `pay_cancel` | `modules/orders/orders.service.ts` `pay` 的三个分支 | order_id、amount、pay_channel、fail_reason、utm_source、utm_campaign |
| `order_complete` | `orders.service.ts` `confirmReceipt` | order_id |
| `order_refund_success` | `orders.service.ts` `refund` | order_id、amount |
| `coupon_claim_success` / `coupon_claim_fail` | `modules/coupons/coupons.service.ts` 领券成功/失败处 | coupon_id、activity_id、discount、reason |
| `risk_hit` | `modules/risk/risk.service.ts` 各规则命中时 | rule_code、risk_level、scene、detail、user_id |
| `admin_login_success` | `modules/admin/admin-auth.controller.ts` 登录成功 | role |
| `admin_risk_handle` | 处理风险成功后（服务端 `admin/risks/:id/handle` 或前端回调） | risk_id、result、rule_code |
| `admin_report_export` | 如后续补业务报表导出 | report_type、row_count |
| `sdk_report_fail` 等 SDK 内部事件 | 不需要迁移，PostHog 自带采集可靠性 | — |

> 服务端事件 `distinctId` 用 `String(userId)`（匿名阶段用 `anonymousId`，可在 `attribution`/订单快照中关联）；前端 `identify` 时用同一 `String(userId)` 即可合并用户轨迹。服务关闭前记得 `await posthogService.flush()`（可放在 `main.ts` 的 `enableShutdownHooks` 或 `OnModuleDestroy`）。

## 5. PostHog 里可直接配置的分析

接入后可在 PostHog 后台配置（无需自己写查询）：
- **Funnel**：注册漏斗（`page_register_view → click_register_submit → register_success`）、首单漏斗（`page_view(home) → product_view → add_to_cart → checkout_view → order_submit → pay_success`）、内容互动漏斗
- **Retention**：以 `page_view` 或任意事件为回访事件，按首次事件 cohort 看 D1/D7
- **Paths**：`$pageview` 页面流转
- **Trends/Web Analytics**：PV/UV、GMV（`pay_success.amount`）、搜索无结果率等
- **Experiments / Feature Flags**：`home_layout`、`pdp_buy_cta`
- **Session Replay / Error tracking**：性能与错误监控可用 PostHog 自带能力替代原来的 `perf_*`/`error_*` 事件
- **Alerts**：可配置事件量突增/突降告警，替代原数据质量看板

## 6. 隐私合规

- 仅在用户同意/公司合规策略允许时初始化 PostHog；可提供 `posthog.opt_out_capturing()` / `opt_in_capturing()` 开关。
- 不要把手机号、密码、地址等敏感信息放进事件属性；`identify` 仅传 user_id 与昵称。
- 配置 `posthog.init(..., { disable_session_recording: true })` 可按需关闭录制。
