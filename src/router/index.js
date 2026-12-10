// Client-side routes (Customer site + dedicated /admin portal)
import { createRouter, createWebHistory } from 'vue-router'
import HomeView from '../views/HomeView.vue'
import AboutView from '../views/AboutView.vue'
import LocationView from '../views/LocationView.vue'
import MenuView from '../views/MenuView.vue'
import ReserveView from '../views/ReserveView.vue'
import MyBookingsView from '../views/MyBookingsView.vue'
import AdminLoginView from '../views/admin/AdminLoginView.vue'
import AdminBookingsView from '../views/admin/AdminBookingsView.vue'
import AdminTablesView from '../views/admin/AdminTablesView.vue'
import AdminMenuView from '../views/admin/AdminMenuView.vue'
import AdminInventoryView from '../views/admin/AdminInventoryView.vue'
import AdminAuditLogView from '../views/admin/AdminAuditLogView.vue'
import { useAuth } from '../composables/useAuth'

const routes = [
  {
    path: '/',
    name: 'home',
    component: HomeView,
  },
  {
    path: '/about',
    name: 'about',
    component: AboutView,
  },
  {
    path: '/location',
    name: 'location',
    component: LocationView,
  },
  {
    path: '/menu',
    name: 'menu',
    component: MenuView,
  },
  {
    path: '/reserve',
    name: 'reserve',
    component: ReserveView,
  },
  {
    path: '/my-bookings',
    name: 'my-bookings',
    component: MyBookingsView,
  },
  {
    path: '/admin/login',
    name: 'admin-login',
    component: AdminLoginView,
    meta: { isAdminArea: true },
  },
  {
    path: '/admin',
    redirect: '/admin/bookings',
    meta: { isAdminArea: true, requiresAdmin: true },
  },
  {
    path: '/admin/bookings',
    name: 'admin-bookings',
    component: AdminBookingsView,
    meta: { isAdminArea: true, requiresAdmin: true },
  },
  {
    path: '/admin/tables',
    name: 'admin-tables',
    component: AdminTablesView,
    meta: { isAdminArea: true, requiresAdmin: true },
  },
  {
    path: '/admin/menu',
    name: 'admin-menu',
    component: AdminMenuView,
    meta: { isAdminArea: true, requiresAdmin: true },
  },
  {
    path: '/admin/inventory',
    name: 'admin-inventory',
    component: AdminInventoryView,
    meta: { isAdminArea: true, requiresAdmin: true },
  },
  {
    path: '/admin/audit-logs',
    name: 'admin-audit-logs',
    component: AdminAuditLogView,
    meta: { isAdminArea: true, requiresAdmin: true },
  },
  {
    path: '/:pathMatch(.*)*',
    redirect: '/',
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior(to, from, savedPosition) {
    if (savedPosition) {
      return savedPosition
    }
    return { top: 0, behavior: 'smooth' }
  },
})

router.beforeEach(async (to) => {
  if (!to.meta.isAdminArea) {
    return true
  }

  const { isAuthenticated, isStaffOrAdmin, role, fetchMe, logout } = useAuth()

  // Auto-logout any active customer session immediately when entering admin routes
  if (isAuthenticated.value && !isStaffOrAdmin.value) {
    await logout()
    if (to.path === '/admin/login' || to.meta.requiresAdmin) {
      return { path: '/' }
    }
  }

  // Only block navigation on /admin if there is no valid local staff/admin session yet
  if (localStorage.getItem('auth_token')) {
    if (isAuthenticated.value && isStaffOrAdmin.value) {
      fetchMe().catch(() => {})
    } else {
      await fetchMe()
    }
  }

  if (role.value === 'staff' && ['admin-bookings', 'admin-tables', 'admin-audit-logs'].includes(to.name)) return '/admin/inventory'

  if (to.meta.requiresAdmin && (!isAuthenticated.value || !isStaffOrAdmin.value)) {
    return { path: '/admin/login' }
  }

  if (to.path === '/admin/login' && isAuthenticated.value && isStaffOrAdmin.value) {
    return { path: '/admin/bookings' }
  }

  return true
})

export default router
