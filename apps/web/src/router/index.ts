import { createRouter, createWebHistory } from 'vue-router'
import MainLayout from '@/components/MainLayout.vue'

declare module 'vue-router' {
  interface RouteMeta {
    title?: string
    requiresAuth?: boolean
    requiresAdmin?: boolean
  }
}

// C 端页面挂在 MainLayout 子路由下
const routes = [
  {
    path: '/',
    component: MainLayout,
    children: [
      { path: '', name: 'home', component: () => import('@/pages/HomePage.vue'), meta: { title: '首页' } },
      { path: 'search', name: 'search', component: () => import('@/pages/SearchPage.vue'), meta: { title: '搜索' } },
      { path: 'content/:id', name: 'content_detail', component: () => import('@/pages/ContentDetail.vue'), meta: { title: '内容详情' } },
      { path: 'product/:id', name: 'product_detail', component: () => import('@/pages/ProductDetail.vue'), meta: { title: '商品详情' } },
      { path: 'cart', name: 'cart', component: () => import('@/pages/CartPage.vue'), meta: { title: '购物车', requiresAuth: true } },
      { path: 'checkout', name: 'checkout', component: () => import('@/pages/CheckoutPage.vue'), meta: { title: '结算', requiresAuth: true } },
      { path: 'pay/:orderId', name: 'pay', component: () => import('@/pages/PayPage.vue'), meta: { title: '支付', requiresAuth: true } },
      { path: 'orders', name: 'order_list', component: () => import('@/pages/OrderList.vue'), meta: { title: '我的订单', requiresAuth: true } },
      { path: 'orders/:id', name: 'order_detail', component: () => import('@/pages/OrderDetail.vue'), meta: { title: '订单详情', requiresAuth: true } },
      { path: 'activity/:id', name: 'activity_detail', component: () => import('@/pages/ActivityDetail.vue'), meta: { title: '活动' } },
      { path: 'coupon-center', name: 'coupon_center', component: () => import('@/pages/CouponCenter.vue'), meta: { title: '领券中心' } },
      { path: 'landing/:slug', name: 'landing', component: () => import('@/pages/LandingPage.vue'), meta: { title: '落地页' } },
      { path: 'me', name: 'me', component: () => import('@/pages/MePage.vue'), meta: { title: '我的', requiresAuth: true } },
      { path: 'guide', name: 'guide', component: () => import('@/pages/GuidePage.vue'), meta: { title: '新手引导', requiresAuth: true } },
      { path: 'invite', name: 'invite', component: () => import('@/pages/InvitePage.vue'), meta: { title: '邀请有礼', requiresAuth: true } },
      { path: 'login', name: 'login', component: () => import('@/pages/LoginPage.vue'), meta: { title: '登录' } },
      { path: 'register', name: 'register', component: () => import('@/pages/RegisterPage.vue'), meta: { title: '注册' } },
    ],
  },
  // 运营后台登录（不套 AdminLayout）
  { path: '/admin/login', name: 'admin_login', component: () => import('@/pages/admin/AdminLogin.vue'), meta: { title: '运营后台登录' } },
  // 运营后台
  {
    path: '/admin',
    component: () => import('@/pages/admin/AdminLayout.vue'),
    meta: { requiresAdmin: true },
    redirect: '/admin/products',
    children: [
      { path: 'products', name: 'admin_products', component: () => import('@/pages/admin/AdminProducts.vue'), meta: { title: '商品管理', requiresAdmin: true } },
      { path: 'activities', name: 'admin_activities', component: () => import('@/pages/admin/AdminActivities.vue'), meta: { title: '活动管理', requiresAdmin: true } },
      { path: 'coupons', name: 'admin_coupons', component: () => import('@/pages/admin/AdminCoupons.vue'), meta: { title: '优惠券管理', requiresAdmin: true } },
      { path: 'campaigns', name: 'admin_campaigns', component: () => import('@/pages/admin/AdminCampaigns.vue'), meta: { title: '渠道投放', requiresAdmin: true } },
      { path: 'experiments', name: 'admin_experiments', component: () => import('@/pages/admin/AdminExperiments.vue'), meta: { title: '实验管理', requiresAdmin: true } },
      { path: 'risks', name: 'admin_risks', component: () => import('@/pages/admin/AdminRisks.vue'), meta: { title: '风控处理', requiresAdmin: true } },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

// 登录守卫
router.beforeEach((to) => {
  if (to.meta.requiresAdmin && !localStorage.getItem('lp_admin_token')) {
    return { path: '/admin/login', query: { redirect: to.fullPath } }
  }
  if (to.meta.requiresAuth && !localStorage.getItem('lp_token')) {
    return { path: '/login', query: { redirect: to.fullPath } }
  }
})

export default router
