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
  const { authToken, isAuthenticated, isStaffOrAdmin, role, fetchMe, syncSessionFromStorage } = useAuth()

  // Always read the latest browser session before checking route permissions
  syncSessionFromStorage()

  // Hydrate the verified user role first if a token exists without a loaded profile
  if (authToken.value && !isAuthenticated.value) {
    await fetchMe(true)
  }

  // Staff/Admin do not use customer booking history; send them straight to their console
  if (to.name === 'my-bookings' && isAuthenticated.value && isStaffOrAdmin.value) {
    return { path: role.value === 'staff' ? '/admin/inventory' : '/admin/bookings', replace: true }
  }

  if (!to.meta.isAdminArea) {
    return true
  }

  // Keep signed-in customers out of /admin and /admin/* without logging them out
  if (isAuthenticated.value && !isStaffOrAdmin.value) {
    return { path: '/', replace: true }
  }

  // Refresh active staff/admin profile in the background so role or status changes stay current
  if (authToken.value && isAuthenticated.value && isStaffOrAdmin.value) {
    fetchMe().catch(() => {})
  }

  if (role.value === 'staff' && ['admin-bookings', 'admin-tables', 'admin-audit-logs'].includes(to.name)) {
    return { path: '/admin/inventory', replace: true }
  }

  if (to.meta.requiresAdmin && (!isAuthenticated.value || !isStaffOrAdmin.value)) {
    return { path: '/admin/login', replace: true }
  }

  if (to.path === '/admin/login' && isAuthenticated.value && isStaffOrAdmin.value) {
    return { path: role.value === 'staff' ? '/admin/inventory' : '/admin/bookings', replace: true }
  }

  return true
})

export default router
