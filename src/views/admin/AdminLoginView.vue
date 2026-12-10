<script setup>
import { ref, watch, onMounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import { Lock, Mail, ArrowRight, ShieldAlert, Loader2 } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { scrollToFirstError } from '../../utils/formScroll'
import { useFormValidation, isValidEmail } from '../../composables/useFormValidation'
import FormFieldMessage from '../../components/ui/FormFieldMessage.vue'

const router = useRouter()
const { authToken, isAuthenticated, isStaffOrAdmin, role, login, fetchMe, syncSessionFromStorage } = useAuth()
const { fieldErrors, onFieldBlur, onFieldInput, validateAll, applyServerErrors } = useFormValidation()

const email = ref('')
const password = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)
const loginCardRef = ref(null)

const scrollError = async () => {
  await nextTick()
  scrollToFirstError(loginCardRef.value)
}

const validators = {
  email: () => {
    const val = email.value.trim()
    if (!val) return 'Enter your staff email address.'
    if (!isValidEmail(val)) return 'Enter a valid email address, such as admin@rodericksteakhouse.ph.'
    return ''
  },
  password: () => (!password.value ? 'Enter your password.' : ''),
}

// Redirect away immediately if this browser already has an active session (customer -> home, staff/admin -> console)
const redirectIfAuthenticated = () => {
  if (!isAuthenticated.value) return false
  if (!isStaffOrAdmin.value) {
    router.replace('/')
    return true
  }
  router.replace(role.value === 'staff' ? '/admin/inventory' : '/admin/bookings')
  return true
}

onMounted(async () => {
  syncSessionFromStorage()
  if (authToken.value && !isAuthenticated.value) {
    await fetchMe(true)
  }
  redirectIfAuthenticated()
})

watch([isAuthenticated, isStaffOrAdmin, role], () => {
  if (!isSubmitting.value) {
    redirectIfAuthenticated()
  }
})

const handleAdminLogin = async () => {
  errorMessage.value = ''

  // Re-check browser storage right before submitting in case another tab signed in
  syncSessionFromStorage()
  if (authToken.value && !isAuthenticated.value) {
    await fetchMe(true)
  }
  if (redirectIfAuthenticated()) return

  if (!validateAll(validators)) {
    await scrollError()
    return
  }

  isSubmitting.value = true
  try {
    const payload = await login(email.value.trim(), password.value, { portal: 'admin' })
    const userRole = payload?.user?.role

    router.replace(userRole === 'staff' ? '/admin/inventory' : '/admin/bookings')
  } catch (err) {
    if (err?.response?.status === 409 && err?.response?.data?.code === 'ACTIVE_SESSION_CONFLICT') {
      await fetchMe(true)
      if (redirectIfAuthenticated()) return
    }
    const fallback = err?.response?.status === 403
      ? 'Access denied. Staff or Administrator account required.'
      : err?.response?.status === 401
        ? 'Invalid email or password. Check your credentials and try again.'
        : 'Unable to reach the sign-in service. Please try again.'
    const { formError } = applyServerErrors(err, fallback, ['email', 'password'])
    if (formError) errorMessage.value = formError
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

    <div ref="loginCardRef" class="hero-enter-lead relative z-10 w-full max-w-md bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden">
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

        <!-- Sign In Form -->
        <form @submit.prevent="handleAdminLogin" novalidate class="space-y-1.5">
          <div :data-error="Boolean(fieldErrors.email)">
            <label for="admin-login-email" class="block text-[10px] font-sans font-medium tracking-[0.24em] text-ivory/55 uppercase mb-1.5">
              Staff Email Address
            </label>
            <div class="relative">
              <Mail class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="admin-login-email"
                v-model="email"
                type="email"
                autocomplete="username"
                :aria-invalid="Boolean(fieldErrors.email)"
                :aria-describedby="fieldErrors.email ? 'admin-login-email-msg' : undefined"
                @blur="onFieldBlur('email', validators.email)"
                @input="errorMessage = ''; onFieldInput('email', validators.email)"
                placeholder="admin@rodericksteakhouse.ph"
                class="w-full pl-9 pr-3 py-2.5 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <FormFieldMessage id="admin-login-email-msg" :error="fieldErrors.email" />
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label for="admin-login-password" class="block text-[10px] font-sans font-medium tracking-[0.24em] text-ivory/55 uppercase mb-1.5">
              Password
            </label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
              <input
                id="admin-login-password"
                v-model="password"
                type="password"
                autocomplete="current-password"
                :aria-invalid="Boolean(fieldErrors.password)"
                :aria-describedby="fieldErrors.password ? 'admin-login-password-msg' : undefined"
                @blur="onFieldBlur('password', validators.password)"
                @input="errorMessage = ''; onFieldInput('password', validators.password)"
                placeholder="••••••••"
                class="w-full pl-9 pr-3 py-2.5 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <FormFieldMessage id="admin-login-password-msg" :error="fieldErrors.password" />
          </div>

          <Transition name="alert-slide">
            <div v-if="errorMessage" role="alert" :data-error="true" class="p-3 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs flex items-start gap-2">
              <ShieldAlert class="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
              <span>{{ errorMessage }}</span>
            </div>
          </Transition>

          <div class="pt-1.5">
            <button
              type="submit"
              :disabled="isSubmitting"
              class="lux-btn w-full py-3 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] font-semibold tracking-[0.24em] uppercase hover:bg-brass-300 hover:border-brass-300 flex items-center justify-center gap-2 disabled:opacity-50"
              :aria-busy="isSubmitting"
            >
              <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
              <span>{{ isSubmitting ? 'Signing in...' : 'Enter Operations Console' }}</span>
              <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
            </button>
          </div>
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
