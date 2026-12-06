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
    class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
    @click.self="emit('close')"
  >
    <div
      ref="modalPanelRef"
      class="relative w-full max-w-md bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden max-h-[92vh] overflow-y-auto"
    >
      <div class="h-[1px] w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>

      <button
        type="button"
        @click="emit('close')"
        class="absolute top-4 right-4 text-ivory/50 hover:text-ivory transition-colors p-1"
        aria-label="Close"
      >
        <X class="w-5 h-5" />
      </button>

      <div class="p-7 sm:p-8">
        <div class="text-center mb-6">
          <div class="flex items-baseline justify-center gap-2 mb-3 select-none">
            <span class="font-bacasime text-xl tracking-[0.2em] uppercase text-ivory leading-none">
              RODERICK
            </span>
            <span class="font-italianno text-2xl text-brass-300/85 leading-none">
              Steakhouse
            </span>
          </div>
          <h2 class="font-bacasime text-2xl sm:text-[1.75rem] tracking-[0.08em] text-ivory uppercase leading-tight">
            {{ activeTab === 'login' ? 'Patron Access' : 'Join the Table' }}
          </h2>
          <p class="font-alegreya text-sm text-ivory/65 mt-1">
            Sign in or create an account to reserve a table.
          </p>
        </div>

        <div class="grid grid-cols-2 border-b border-ivory/15 mb-6 text-[11px] font-sans tracking-[0.22em] uppercase">
          <button
            type="button"
            @click="activeTab = 'login'; errorMessage = ''; fieldErrors = {}"
            class="py-2.5 border-b-[1.5px] -mb-[1px] transition-colors"
            :class="activeTab === 'login'
              ? 'border-brass-300 text-ivory font-semibold'
              : 'border-transparent text-ivory/50 hover:text-ivory'"
          >
            Sign In
          </button>
          <button
            type="button"
            @click="activeTab = 'register'; errorMessage = ''; fieldErrors = {}"
            class="py-2.5 border-b-[1.5px] -mb-[1px] transition-colors"
            :class="activeTab === 'register'
              ? 'border-brass-300 text-ivory font-semibold'
              : 'border-transparent text-ivory/50 hover:text-ivory'"
          >
            Create Account
          </button>
        </div>

        <!-- Sign In Form -->
        <form v-if="activeTab === 'login'" @submit.prevent="handleLogin" novalidate class="space-y-4">
          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.24em] text-ivory/55 uppercase mb-1.5">Email Address</label>
            <div class="relative">
              <Mail class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="email"
                type="email"
                @input="clearFieldError('email'); errorMessage = ''"
                placeholder="you@example.com"
                class="w-full pl-9 pr-3 py-2.5 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.24em] text-ivory/55 uppercase mb-1.5">Password</label>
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

          <p v-if="errorMessage" role="alert" :data-error="true" class="p-3 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] font-semibold tracking-[0.24em] uppercase hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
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
              <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-ivory/55 uppercase mb-1">First Name</label>
              <div class="relative">
                <User class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  v-model="firstName"
                  type="text"
                  @input="clearFieldError('first_name')"
                  placeholder="First name"
                  class="w-full pl-9 pr-3 py-2 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                  :class="fieldErrors.first_name ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
                />
              </div>
              <p v-if="fieldErrors.first_name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.first_name }}</p>
            </div>
            <div :data-error="Boolean(fieldErrors.last_name)">
              <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-ivory/55 uppercase mb-1">Last Name</label>
              <input
                v-model="lastName"
                type="text"
                @input="clearFieldError('last_name')"
                placeholder="Last name"
                class="w-full px-3 py-2 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.last_name ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
              <p v-if="fieldErrors.last_name" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.last_name }}</p>
            </div>
          </div>

          <div :data-error="Boolean(fieldErrors.phone)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-ivory/55 uppercase mb-1">Phone Number</label>
            <div class="relative">
              <Phone class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="phone"
                type="text"
                @input="clearFieldError('phone')"
                placeholder="+63 917 000 0000"
                class="w-full pl-9 pr-3 py-2 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.phone ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <p v-if="fieldErrors.phone" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.phone }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.email)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-ivory/55 uppercase mb-1">Email Address</label>
            <div class="relative">
              <Mail class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="email"
                type="email"
                @input="clearFieldError('email')"
                placeholder="you@example.com"
                class="w-full pl-9 pr-3 py-2 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <p v-if="fieldErrors.email" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.email }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-ivory/55 uppercase mb-1">Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="password"
                type="password"
                @input="clearFieldError('password')"
                placeholder="Min. 8 characters"
                class="w-full pl-9 pr-3 py-2 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <p v-if="fieldErrors.password" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password }}</p>
          </div>

          <div :data-error="Boolean(fieldErrors.password_confirmation)">
            <label class="block text-[10px] font-sans font-medium tracking-[0.22em] text-ivory/55 uppercase mb-1">Confirm Password</label>
            <div class="relative">
              <Lock class="w-4 h-4 text-ivory/40 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                v-model="passwordConfirmation"
                type="password"
                @input="clearFieldError('password_confirmation')"
                placeholder="Re-enter password"
                class="w-full pl-9 pr-3 py-2 bg-obsidian-950 border text-ivory text-base sm:text-sm placeholder:text-ivory/30 focus:outline-none transition-colors"
                :class="fieldErrors.password_confirmation ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
            </div>
            <p v-if="fieldErrors.password_confirmation" class="mt-1 text-[11px] text-rose-400">{{ fieldErrors.password_confirmation }}</p>
          </div>

          <p v-if="errorMessage" role="alert" :data-error="true" class="p-3 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
            {{ errorMessage }}
          </p>

          <button
            type="submit"
            :disabled="isSubmitting"
            class="w-full py-3 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] font-semibold tracking-[0.24em] uppercase hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50"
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
