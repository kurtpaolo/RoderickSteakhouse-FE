<script setup>
import { ref, nextTick, watch } from 'vue'
import { X, Lock, Mail, User, Phone, ArrowRight, Loader2 } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { scrollToFirstError } from '../../utils/formScroll'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'login-success'])

const { login, register } = useAuth()

const activeTab = ref('login')
const email = ref('')
const password = ref('')
const passwordConfirmation = ref('')
const firstName = ref('')
const lastName = ref('')
const phone = ref('')
const errorMessage = ref('')
const fieldErrors = ref({})
const isSubmitting = ref(false)
const modalPanelRef = ref(null)

watch([activeTab, () => props.isOpen], () => {
  for (const field of [email, password, passwordConfirmation, firstName, lastName, phone]) field.value = ''
  fieldErrors.value = {}
  errorMessage.value = ''
  if (!props.isOpen) activeTab.value = 'login'
})

const scrollError = async () => {
  await nextTick()
  scrollToFirstError(modalPanelRef.value)
}

const clearFieldError = (field) => {
  if (fieldErrors.value[field]) {
    delete fieldErrors.value[field]
  }
}

const applyErrorResponse = async (err, fallback) => {
  const errors = err?.response?.data?.errors
  if (errors) {
    for (const [key, messages] of Object.entries(errors)) {
      if (messages?.[0]) fieldErrors.value[key] = messages[0]
    }
    await scrollError()
    return
  }
  errorMessage.value = err?.response?.data?.message || fallback
  await scrollError()
}

const handleLogin = async () => {
  errorMessage.value = ''
  fieldErrors.value = {}
  if (!email.value.trim()) fieldErrors.value.email = 'Please enter your email address.'
  if (!password.value) fieldErrors.value.password = 'Please enter your password.'
  if (Object.keys(fieldErrors.value).length > 0) {
    await scrollError()
    return
  }

  isSubmitting.value = true
  try {
    await login(email.value, password.value)
    emit('login-success')
    emit('close')
  } catch (err) {
    await applyErrorResponse(err, 'Unable to sign in. Please check your credentials.')
  } finally {
    isSubmitting.value = false
  }
}

const handleRegister = async () => {
  errorMessage.value = ''
  fieldErrors.value = {}
  if (!firstName.value.trim()) fieldErrors.value.first_name = 'First name is required.'
  if (!lastName.value.trim()) fieldErrors.value.last_name = 'Last name is required.'
  if (!phone.value.trim()) fieldErrors.value.phone = 'Phone number is required.'
  if (!email.value.trim()) fieldErrors.value.email = 'Email address is required.'
  if (!password.value) {
    fieldErrors.value.password = 'Password is required.'
  } else if (password.value.length < 12) {
    fieldErrors.value.password = 'Password must be at least 12 characters.'
  }
  if (!passwordConfirmation.value) {
    fieldErrors.value.password_confirmation = 'Please confirm your password.'
  } else if (passwordConfirmation.value !== password.value) {
    fieldErrors.value.password_confirmation = 'Passwords do not match.'
  }
  if (Object.keys(fieldErrors.value).length > 0) {
    await scrollError()
    return
  }

  isSubmitting.value = true
  try {
    await register({
      first_name: firstName.value,
      last_name: lastName.value,
      phone: phone.value,
      email: email.value,
      password: password.value,
      password_confirmation: passwordConfirmation.value,
    })
    emit('login-success')
    emit('close')
  } catch (err) {
    await applyErrorResponse(err, 'Unable to create your account.')
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <div
    v-if="isOpen" role="dialog" aria-modal="true" aria-label="Sign in or register"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85 backdrop-blur-sm"
    @click.self="emit('close')"
  >
    <div
      ref="modalPanelRef"
      class="relative w-full max-w-[460px] rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
    >
      <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>

      <button
        type="button"
        @click="emit('close')"
        class="absolute top-4 right-4 text-white/60 hover:text-white transition-colors p-1.5"
        aria-label="Close"
      >
        <X class="w-4 h-4" />
      </button>

      <div class="px-7 sm:px-8 pt-8 pb-7">
        <!-- Wordmark & Intro -->
        <div class="text-center mb-6">
          <div class="flex items-baseline justify-center gap-2 select-none">
            <span class="font-bacasime text-lg tracking-[0.2em] uppercase text-white/90 leading-none">
              RODERICK
            </span>
            <span class="font-italianno text-2xl text-brass-300/90 leading-none">
              Steakhouse
            </span>
          </div>

          <h2 class="font-bacasime text-3xl tracking-[0.04em] text-white leading-tight mt-4">
            {{ activeTab === 'login' ? 'Welcome Back' : 'Create Account' }}
          </h2>
          <p class="font-alegreya text-[15px] text-white/75 leading-relaxed mt-2 max-w-sm mx-auto">
            Sign in to your account or create one to reserve your table and enjoy a memorable dining experience with us.
          </p>
        </div>

        <!-- Tabs -->
        <div class="grid grid-cols-2 border-b border-white/15 mb-6 text-[11px] font-sans tracking-[0.2em] uppercase">
          <button
            type="button"
            @click="activeTab = 'login'; errorMessage = ''; fieldErrors = {}"
            class="py-3 border-b-2 -mb-px transition-colors"
            :class="activeTab === 'login'
              ? 'border-white text-white font-semibold'
              : 'border-transparent text-white/55 hover:text-white'"
          >
            Sign In
          </button>
          <button
            type="button"
            @click="activeTab = 'register'; errorMessage = ''; fieldErrors = {}"
            class="py-3 border-b-2 -mb-px transition-colors"
            :class="activeTab === 'register'
              ? 'border-white text-white font-semibold'
              : 'border-transparent text-white/55 hover:text-white'"
          >
            Create Account
          </button>
        </div>

        <!-- Sign In Form -->
        <form v-if="activeTab === 'login'" @submit.prevent="handleLogin" novalidate class="space-y-4">
          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-white/75 uppercase mb-1.5">Email Address</label>
            <div class="relative">
              <Mail class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                v-model="email" name="email" autocomplete="section-signin username"
                type="email"
                @input="clearFieldError('email'); errorMessage = ''"
                placeholder="you@example.com"
                class="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1.5 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-white/75 uppercase mb-1.5">Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                v-model="password" name="password" autocomplete="section-signin current-password"
                type="password"
                @input="clearFieldError('password'); errorMessage = ''"
                placeholder="••••••••"
                class="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
            </div>
            <p v-if="fieldErrors.password" class="mt-1.5 text-[11px] text-rose-400">{{ fieldErrors.password }}</p>
          </div>

          <p v-if="errorMessage" role="alert" :data-error="true" class="p-3.5 rounded-sm bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs">
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
            :aria-busy="isSubmitting"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Signing in...' : 'Sign In' }}</span>
            <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
          </button>
        </form>

        <!-- Register Form -->
        <form v-else @submit.prevent="handleRegister" novalidate class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div :data-error="Boolean(fieldErrors.first_name)">
              <label class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">First Name</label>
              <div class="relative">
                <User class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  v-model="firstName" name="firstName" autocomplete="section-register given-name"
                  type="text"
                  @input="clearFieldError('first_name')"
                  placeholder="First name"
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.first_name ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
              </div>
              <p v-if="fieldErrors.first_name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.first_name }}</p>
            </div>
            <div :data-error="Boolean(fieldErrors.last_name)">
              <label class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">Last Name</label>
              <input
                v-model="lastName" name="lastName" autocomplete="section-register family-name"
                type="text"
                @input="clearFieldError('last_name')"
                placeholder="Last name"
                class="w-full px-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                :class="fieldErrors.last_name ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
              <p v-if="fieldErrors.last_name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.last_name }}</p>
            </div>
          </div>

          <div :data-error="Boolean(fieldErrors.phone)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">Phone Number</label>
            <div class="relative">
              <Phone class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                v-model="phone" name="phone" autocomplete="section-register tel"
                type="text"
                @input="clearFieldError('phone')"
                placeholder="+63 917 000 0000"
                class="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                :class="fieldErrors.phone ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
            </div>
            <p v-if="fieldErrors.phone" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.phone }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">Email Address</label>
            <div class="relative">
              <Mail class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                v-model="email" name="email" autocomplete="section-register email"
                type="email"
                @input="clearFieldError('email')"
                placeholder="you@example.com"
                class="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                v-model="password" name="password" autocomplete="section-register new-password"
                type="password"
                @input="clearFieldError('password')"
                placeholder="Min. 12 characters"
                class="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password_confirmation)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">Confirm Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                v-model="passwordConfirmation" name="passwordConfirmation" autocomplete="section-register new-password"
                type="password"
                @input="clearFieldError('password_confirmation')"
                placeholder="Re-enter password"
                class="w-full pl-10 pr-3.5 py-2.5 rounded-sm bg-obsidian-950/90 border text-white text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                :class="fieldErrors.password_confirmation ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
              />
            </div>
            <p v-if="fieldErrors.password_confirmation" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password_confirmation }}</p>
          </div>

          <p v-if="errorMessage" role="alert" :data-error="true" class="p-3.5 rounded-sm bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs">
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-200 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
            :aria-busy="isSubmitting"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Creating account...' : 'Create Account' }}</span>
            <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
