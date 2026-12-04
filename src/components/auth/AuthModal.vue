<script setup>
import { ref, nextTick } from 'vue'
import { X, Lock, Mail, User, Phone, ArrowRight, Loader2 } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { scrollToFirstError } from '../../utils/formScroll'

defineProps({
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
  } else if (password.value.length < 8) {
    fieldErrors.value.password = 'Password must be at least 8 characters.'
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
    v-if="isOpen"
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
    @click.self="emit('close')"
  >
    <div
      ref="modalPanelRef"
      class="relative w-full max-w-md bg-espresso-900 border border-brass-400/40 rounded-xl shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
    >
      <div class="h-1 w-full bg-gradient-to-r from-brass-400/20 via-brass-400 to-brass-400/20"></div>

      <button
        @click="emit('close')"
        class="absolute top-4 right-4 text-ivory-muted hover:text-ivory transition-colors p-1"
        aria-label="Close"
      >
        <X class="w-5 h-5" />
      </button>

      <div class="p-8">
        <div class="text-center mb-6">
          <div class="inline-flex items-center justify-center w-12 h-12 border border-brass-400/60 rounded-full mb-3 text-brass-400 bg-obsidian-950">
            <span class="font-cinzel text-xl font-bold tracking-widest">R</span>
          </div>
          <h2 class="text-2xl font-cinzel tracking-widest text-ivory uppercase">Patron Sign In</h2>
          <p class="text-xs text-ivory-muted tracking-wider mt-1 uppercase">
            Sign in or create an account to reserve a table
          </p>
        </div>

        <div class="grid grid-cols-2 gap-2 mb-5 p-1 bg-obsidian-950 border border-brass-400/25 rounded-lg">
          <button
            @click="activeTab = 'login'; errorMessage = ''; fieldErrors = {}"
            :class="[
              'py-2 rounded text-xs font-cinzel tracking-widest uppercase transition-all',
              activeTab === 'login' ? 'bg-brass-400 text-obsidian-950 font-bold' : 'text-ivory-muted hover:text-ivory'
            ]"
          >
            Sign In
          </button>
          <button
            @click="activeTab = 'register'; errorMessage = ''; fieldErrors = {}"
            :class="[
              'py-2 rounded text-xs font-cinzel tracking-widest uppercase transition-all',
              activeTab === 'register' ? 'bg-brass-400 text-obsidian-950 font-bold' : 'text-ivory-muted hover:text-ivory'
            ]"
          >
            Register
          </button>
        </div>

        <!-- Sign In Form -->
        <form v-if="activeTab === 'login'" @submit.prevent="handleLogin" novalidate class="space-y-4">
          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1.5">Email Address</label>
            <div class="relative">
              <Mail class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="email"
                type="email"
                @input="clearFieldError('email'); errorMessage = ''"
                placeholder="you@example.com"
                class="w-full pl-9 pr-3 py-2.5 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1.5">Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="password"
                type="password"
                @input="clearFieldError('password'); errorMessage = ''"
                placeholder="••••••••"
                class="w-full pl-9 pr-3 py-2.5 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password }}</p>
          </div>

          <p v-if="errorMessage" role="alert" :data-error="true" class="p-2.5 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 rounded-lg bg-brass-400 text-obsidian-950 font-cinzel text-xs font-bold tracking-widest uppercase hover:bg-brass-300 transition-colors flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Signing In...' : 'Sign In' }}</span>
            <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
          </button>
        </form>

        <!-- Register Form -->
        <form v-else @submit.prevent="handleRegister" novalidate class="space-y-3.5">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div :data-error="Boolean(fieldErrors.first_name)">
              <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1">First Name</label>
              <div class="relative">
                <User class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  v-model="firstName"
                  type="text"
                  @input="clearFieldError('first_name')"
                  placeholder="First name"
                  class="w-full pl-9 pr-3 py-2 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                  :class="fieldErrors.first_name ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
                />
              </div>
              <p v-if="fieldErrors.first_name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.first_name }}</p>
            </div>
            <div :data-error="Boolean(fieldErrors.last_name)">
              <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1">Last Name</label>
              <input
                v-model="lastName"
                type="text"
                @input="clearFieldError('last_name')"
                placeholder="Last name"
                class="w-full px-3 py-2 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                :class="fieldErrors.last_name ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
              <p v-if="fieldErrors.last_name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.last_name }}</p>
            </div>
          </div>

          <div :data-error="Boolean(fieldErrors.phone)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1">Phone Number</label>
            <div class="relative">
              <Phone class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="phone"
                type="text"
                @input="clearFieldError('phone')"
                placeholder="+63 917 000 0000"
                class="w-full pl-9 pr-3 py-2 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                :class="fieldErrors.phone ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.phone" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.phone }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1">Email Address</label>
            <div class="relative">
              <Mail class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="email"
                type="email"
                @input="clearFieldError('email')"
                placeholder="you@example.com"
                class="w-full pl-9 pr-3 py-2 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1">Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="password"
                type="password"
                @input="clearFieldError('password')"
                placeholder="Min. 8 characters"
                class="w-full pl-9 pr-3 py-2 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password_confirmation)">
            <label class="block text-[11px] font-semibold tracking-wider text-brass-300 uppercase mb-1">Confirm Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory-muted absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="passwordConfirmation"
                type="password"
                @input="clearFieldError('password_confirmation')"
                placeholder="Re-enter password"
                class="w-full pl-9 pr-3 py-2 rounded-lg bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory-muted/45 focus:outline-none"
                :class="fieldErrors.password_confirmation ? 'border-rose-500 focus:border-rose-400' : 'border-brass-400/30 focus:border-brass-400'"
              />
            </div>
            <p v-if="fieldErrors.password_confirmation" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password_confirmation }}</p>
          </div>

          <p v-if="errorMessage" role="alert" :data-error="true" class="p-2.5 rounded bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs">
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 rounded-lg bg-brass-400 text-obsidian-950 font-cinzel text-xs font-bold tracking-widest uppercase hover:bg-brass-300 transition-colors flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Creating Account...' : 'Create Account' }}</span>
            <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  </div>
</template>
