<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Lock, Mail, ArrowRight, ShieldAlert, Loader2 } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { scrollToFirstError } from '../../utils/formScroll'

const route = useRoute()
const router = useRouter()
const { isAuthenticated, isStaffOrAdmin, login, logout } = useAuth()

const email = ref('')
const password = ref('')
const errorMessage = ref('')
const fieldErrors = ref({})
const infoMessage = ref('')
const isSubmitting = ref(false)
const loginCardRef = ref(null)

const scrollError = async () => {
  await nextTick()
  scrollToFirstError(loginCardRef.value)
}

const clearFieldError = (field) => {
  if (fieldErrors.value[field]) {
    delete fieldErrors.value[field]
  }
}

onMounted(async () => {
  if (route.query.notice === 'customer_logged_out') {
    infoMessage.value = 'Active customer session was signed out. Sign in with staff credentials.'
  } else if (isAuthenticated.value && !isStaffOrAdmin.value) {
    await logout()
    infoMessage.value = 'Active customer session was signed out for security.'
  }
})

const handleAdminLogin = async () => {
  errorMessage.value = ''
  fieldErrors.value = {}
  infoMessage.value = ''
  if (!email.value.trim()) fieldErrors.value.email = 'Please enter your staff email.'
  if (!password.value) fieldErrors.value.password = 'Please enter your password.'
  if (Object.keys(fieldErrors.value).length > 0) {
    await scrollError()
    return
  }

  isSubmitting.value = true
  try {
    const payload = await login(email.value, password.value)
    const userRole = payload?.user?.role

    if (userRole !== 'admin' && userRole !== 'staff') {
      await logout()
      errorMessage.value = 'Access denied. Staff or Administrator account required.'
      await scrollError()
      return
    }

    router.replace('/admin/bookings')
  } catch (err) {
    const errors = err?.response?.data?.errors
    if (errors) {
      for (const [key, messages] of Object.entries(errors)) {
        if (messages?.[0]) fieldErrors.value[key] = messages[0]
      }
    } else {
      errorMessage.value = err?.response?.data?.message || (err?.response?.status === 401
        ? 'Invalid email or password.'
        : 'Unable to reach the sign-in service. Please try again.')
    }
    await scrollError()
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div class="relative min-h-screen bg-obsidian-950 text-ivory flex items-center justify-center p-4 overflow-hidden">
    <!-- Subtle Warm Radial Ambient Glow -->
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_20%,rgba(197,160,89,0.06)_0%,transparent_55%)]"
    ></div>

    <div ref="loginCardRef" class="relative z-10 w-full max-w-md bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden">
      <div class="h-[1px] w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>

      <div class="p-8 sm:p-9 space-y-6">
        <div class="text-center">
          <div class="flex items-baseline justify-center gap-2 mb-3 select-none">
            <span class="font-bacasime text-xl tracking-[0.2em] uppercase text-ivory leading-none">
              RODERICK
            </span>
            <span class="font-italianno text-2xl text-brass-300/85 leading-none">
              Steakhouse
            </span>
          </div>
          <h1 class="font-bacasime text-2xl sm:text-[1.75rem] tracking-[0.12em] text-ivory uppercase leading-tight">
            Operations Portal
          </h1>
          <p class="text-[10px] font-sans text-ivory/50 tracking-[0.28em] mt-1.5 uppercase">
            Authorized Staff &amp; Management
          </p>
        </div>

        <div v-if="infoMessage" class="p-3 bg-amber-950/50 border border-amber-500/35 text-amber-200 text-xs">
          {{ infoMessage }}
        </div>

        <!-- Sign In Form -->
        <form @submit.prevent="handleAdminLogin" novalidate class="space-y-4">
          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.24em] text-ivory/55 uppercase mb-1.5">
              Staff Email Address
            </label>
            <div class="relative">
              <Mail class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="email"
                type="email"
                @input="clearFieldError('email'); errorMessage = ''"
                placeholder="admin@rodericksteakhouse.ph"
                class="w-full pl-9 pr-3 py-2.5 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.24em] text-ivory/55 uppercase mb-1.5">
              Password
            </label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="password"
                type="password"
                @input="clearFieldError('password'); errorMessage = ''"
                placeholder="••••••••"
                class="w-full pl-9 pr-3 py-2.5 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password }}</p>
          </div>

          <div v-if="errorMessage" role="alert" :data-error="true" class="p-3 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs flex items-center gap-2">
            <ShieldAlert class="w-4 h-4 text-rose-400 flex-shrink-0" />
            <span>{{ errorMessage }}</span>
          </div>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] font-semibold tracking-[0.24em] uppercase hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all flex items-center justify-center gap-2 disabled:opacity-50"
            :aria-busy="isSubmitting"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Signing in...' : 'Enter Operations Console' }}</span>
            <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
          </button>
        </form>

        <div class="pt-4 border-t border-ivory/10 text-center">
          <router-link
            to="/"
            class="text-[10px] font-sans tracking-[0.24em] uppercase text-ivory/50 hover:text-ivory transition-colors"
          >
            ← Return to Public Site
          </router-link>
        </div>
      </div>
    </div>
  </div>
</template>
