# 轻选 LitePick —— 纯业务版（待接入 PostHog）

从 `D:\projects\test_maidian`（自研埋点 Demo）中抽离出来的**纯业务代码**：保留 C 端商城/内容/活动/交易/增长玩法与运营后台管理能力，移除了自研埋点 SDK、采集服务、分析看板与埋点报表，便于后续直接接入第三方 **PostHog** 做行为分析与监控。

## 目录

```
apps/server   NestJS 10 + TypeORM + MySQL：纯业务接口（C 端 + 运营后台）
apps/web      Vue 3 + Vite + Element Plus：C 端页面 + /admin 运营后台
docs/PostHog接入指南.md   后续接 PostHog 的埋点事件对照表与代码挂载点
```

> 原项目 `D:\projects\test_maidian`（含自研埋点体系 + 15 个分析看板）保留不动，可作对照。

## 环境

- Node.js 20+（已验证 22）、pnpm 10
- MySQL 8.0（本机运行；服务端启动时自动创建 `litepick_business` 库并同步表结构）

## 启动

1. 配置 `apps/server/.env`（可从 `.env.example` 复制）：

```env
DB_HOST=127.0.0.1
DB_PORT=3306
DB_USER=root
DB_PASSWORD=你的密码
DB_NAME=litepick_business
PORT=3000
JWT_SECRET=litepick-business-secret
```

2. 安装依赖并灌入业务演示数据：

```bash
pnpm install
pnpm seed
```

> `pnpm seed` 会清空 `litepick_business` 库的业务表并生成演示数据（20 个用户、50 个商品、20 条内容、5 个活动、券、渠道、实验、历史订单/售后等）。

3. 启动（后端 3000，前端 5173）：

```bash
pnpm dev
```

访问：
- C 端：http://localhost:5173
- 运营后台：http://localhost:5173/admin/login
- 健康检查：http://localhost:3000/api/health

演示账号：
- C 端：`13800000001` ~ `13800000020`，密码 `123456`（也可自行注册）
- 运营后台：`admin` / `admin123`（首次登录有 3 步新手引导）

## 业务功能范围

**C 端**
- 首页：Banner、分类 Tab、内容/商品混排推荐流、A/B 布局实验（`home_layout`）
- 搜索：热词、历史、结果列表、无结果、改词
- 内容：图文/视频详情、阅读/播放、点赞、收藏、评论、分享
- 商品：详情、SKU、收藏/分享（后端持久化计数）、加购、立即购买、详情页按钮文案实验（`pdp_buy_cta`）
- 交易：购物车、结算（地址/优惠券）、下单、模拟支付（成功/失败/取消）、订单列表/详情、确认收货、退款
- 活动与增长：活动页、领券中心、领券/限领/库存校验、落地页（UTM 记录）、注册/登录、邀请有礼、新手引导、邀请链接
- 其它：商品/内容分享落地、消息订阅本地开关

**运营后台（`/admin`）**
- 登录、新手引导（3 步：新建商品 → 新建活动 → 查看大屏占位入口已移除，见下）
- 商品管理（新建/编辑/SKU/上下架）
- 活动管理、优惠券管理
- 渠道投放（utm 来源/活动/成本）
- 实验管理（开关、流量比例）
- 风控处理（放行/拦截，基于 `risk_records`）

**服务端保留的纯业务能力**
- JWT 鉴权（C 端 user scope / 后台 admin scope）
- 订单/支付/退款/优惠券/库存事务
- 营销归因：`attribution` 表记录首次 UTM 来源，注册/登录时绑定用户，下单/支付时落到订单快照
- 业务风控：登录暴力破解、异常地区登录、下单频率、领券滥用（纯业务表规则，不再依赖埋点事件）
- 前端 A/B 分流：本地确定性哈希（详见 `apps/web/src/stores/experiment.ts`），不依赖埋点 SDK

## 已移除内容（与埋点/分析相关）

- `packages/event-schema`、`packages/tracker-sdk`（自研事件字典与 SDK）
- 服务端：`collect/`（采集管道/实时计算/事件总线）、`analytics/`（15 个分析接口与导出）、`demo/`（性能演示触发接口）
- 前端：`/analytics/**` 分析看板、`PerfDemo`/`BlankPage`、`tracker/`、`useExpose`、`api/analytics.ts`、`BaseChart`
- 运营后台：事件字典、报表导出（依赖分析接口）
- 埋点数据库表：`analytics_events`、`analytics_event_dict`、`analytics_alert`
- 业务代码中所有 `tracker.track(...)` / `trackServer(...)` 事件上报调用
- 后台新手引导保留 3 步：新建商品 → 新建活动 → 查看数据看板（跳转 `/admin/experiments`；见 `apps/web/src/stores/admin.ts`）

## 后续接入 PostHog

见 `docs/PostHog接入指南.md`：包含依赖安装、环境变量、初始化代码、C 端/服务端事件对照表，以及每个事件在现有业务代码中的推荐挂载位置。

## 常用脚本

```bash
pnpm dev          # 同时启动 server + web
pnpm seed         # 重置并生成业务演示数据（litepick_business 库）
pnpm build        # 构建 server + web
pnpm typecheck    # 类型检查
```
