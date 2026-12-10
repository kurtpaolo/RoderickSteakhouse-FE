<script setup>
import { ref, computed, nextTick, watch } from 'vue'
import { X, Lock, Mail, User, Phone, ArrowRight, Loader2, AlertCircle } from 'lucide-vue-next'
import { useAuth } from '../../composables/useAuth'
import { scrollToFirstError } from '../../utils/formScroll'
import { useFormValidation, isValidEmail, isValidPersonName } from '../../composables/useFormValidation'
import FormFieldMessage from '../ui/FormFieldMessage.vue'

const props = defineProps({
  isOpen: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['close', 'login-success'])

const { authToken, isAuthenticated, login, register, fetchMe, syncSessionFromStorage } = useAuth()
const { fieldErrors, onFieldBlur, onFieldInput, validateAll, applyServerErrors, resetValidation } = useFormValidation()

const activeTab = ref('login')
const email = ref('')
const password = ref('')
const passwordConfirmation = ref('')
const firstName = ref('')
const lastName = ref('')
const phone = ref('')
const errorMessage = ref('')
const isSubmitting = ref(false)
const modalPanelRef = ref(null)

watch([activeTab, () => props.isOpen], () => {
  for (const field of [email, password, passwordConfirmation, firstName, lastName, phone]) field.value = ''
  resetValidation()
  errorMessage.value = ''
  if (!props.isOpen) activeTab.value = 'login'
})

const scrollError = async () => {
  await nextTick()
  scrollToFirstError(modalPanelRef.value)
}

// Field validators (clear, actionable guidance explaining what is wrong and how to fix it)
const loginValidators = {
  email: () => {
    const val = email.value.trim()
    if (!val) return 'Enter your email address.'
    if (!isValidEmail(val)) return 'Enter a valid email address, such as name@example.com.'
    return ''
  },
  password: () => (!password.value ? 'Enter your password.' : ''),
}

const registerValidators = {
  first_name: () => {
    if (!firstName.value.trim()) return 'Enter your first name.'
    if (!isValidPersonName(firstName.value)) return 'Use letters only for your first name (no numbers).'
    return ''
  },
  last_name: () => {
    if (!lastName.value.trim()) return 'Enter your last name.'
    if (!isValidPersonName(lastName.value)) return 'Use letters only for your last name (no numbers).'
    return ''
  },
  phone: () => {
    if (!phone.value) return 'Enter your phone number.'
    if (phone.value.length !== 11) return `Enter all 11 digits (${phone.value.length}/11 entered).`
    return ''
  },
  email: () => {
    const val = email.value.trim()
    if (!val) return 'Enter your email address.'
    if (!isValidEmail(val)) return 'Enter a valid email address, such as name@example.com.'
    return ''
  },
  password: () => {
    if (!password.value) return 'Create a password with at least 8 characters.'
    if (password.value.length < 8) return `Use at least 8 characters (${password.value.length}/8 entered).`
    return ''
  },
  password_confirmation: () => {
    if (!passwordConfirmation.value) return 'Re-enter your password to confirm.'
    if (passwordConfirmation.value !== password.value) return 'Passwords do not match. Re-enter the same password.'
    return ''
  },
}

const formatPhoneDisplay = (digits) => {
  if (digits.length <= 4) return digits
  if (digits.length <= 7) return `${digits.slice(0, 4)} ${digits.slice(4)}`
  return `${digits.slice(0, 4)} ${digits.slice(4, 7)} ${digits.slice(7, 11)}`
}

const formattedPhone = computed(() => formatPhoneDisplay(phone.value))

const handlePhoneInput = (event) => {
  const rawDigits = String(event.target.value || '').replace(/\D/g, '').slice(0, 11)
  phone.value = rawDigits
  event.target.value = formatPhoneDisplay(rawDigits)
  errorMessage.value = ''
  onFieldInput('phone', registerValidators.phone)
}

const sanitizeNameInput = (fieldKey, event) => {
  const cleaned = String(event.target.value || '').replace(/[^\p{L}\s.'-]/gu, '').slice(0, 60)
  if (fieldKey === 'first_name') {
    firstName.value = cleaned
  } else if (fieldKey === 'last_name') {
    lastName.value = cleaned
  }
  event.target.value = cleaned
  errorMessage.value = ''
  onFieldInput(fieldKey, registerValidators[fieldKey])
}

watch(isAuthenticated, (signedIn) => {
  if (signedIn && props.isOpen && !isSubmitting.value) {
    emit('close')
  }
})

// Block submitting a second login/register if another tab already signed in
const closeIfAlreadyAuthenticated = async () => {
  syncSessionFromStorage()
  if (authToken.value && !isAuthenticated.value) {
    await fetchMe(true)
  }
  if (isAuthenticated.value) {
    emit('close')
    return true
  }
  return false
}

const handleLogin = async () => {
  errorMessage.value = ''
  if (await closeIfAlreadyAuthenticated()) return
  if (!validateAll(loginValidators)) {
    await scrollError()
    return
  }

  isSubmitting.value = true
  try {
    await login(email.value.trim(), password.value)
    emit('login-success')
    emit('close')
  } catch (err) {
    if (err?.response?.status === 409 && err?.response?.data?.code === 'ACTIVE_SESSION_CONFLICT') {
      await fetchMe(true)
      if (isAuthenticated.value) {
        emit('close')
        return
      }
    }
    const { formError } = applyServerErrors(err, 'Invalid email or password. Check your credentials and try again.', ['email', 'password'])
    if (formError) errorMessage.value = formError
    await scrollError()
  } finally {
    isSubmitting.value = false
  }
}

const handleRegister = async () => {
  errorMessage.value = ''
  if (await closeIfAlreadyAuthenticated()) return
  if (!validateAll(registerValidators)) {
    await scrollError()
    return
  }

  isSubmitting.value = true
  try {
    await register({
      first_name: firstName.value.trim(),
      last_name: lastName.value.trim(),
      phone: phone.value.trim(),
      email: email.value.trim(),
      password: password.value,
      password_confirmation: passwordConfirmation.value,
    })
    emit('login-success')
    emit('close')
  } catch (err) {
    if (err?.response?.status === 409 && err?.response?.data?.code === 'ACTIVE_SESSION_CONFLICT') {
      await fetchMe(true)
      if (isAuthenticated.value) {
        emit('close')
        return
      }
    }
    const { formError } = applyServerErrors(
      err,
      'Unable to create your account right now. Please try again.',
      ['first_name', 'last_name', 'phone', 'email', 'password', 'password_confirmation'],
    )
    if (formError) errorMessage.value = formError
    await scrollError()
  } finally {
    isSubmitting.value = false
  }
}
</script>

<template>
  <Transition name="lux-modal">
    <div
      v-if="isOpen"
      role="dialog"
      aria-modal="true"
      aria-label="Sign in or register"
      class="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-obsidian-950/85 backdrop-blur-sm"
      @keydown.esc.stop="emit('close')"
      @click.self="emit('close')"
    >
      <div
        ref="modalPanelRef"
        class="lux-modal-panel relative w-full max-w-[460px] rounded-none bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden max-h-[92dvh] overflow-y-auto overscroll-contain"
      >
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>

        <button
          type="button"
          @click="emit('close')"
          class="absolute top-3.5 right-3.5 text-white/60 hover:text-white transition-colors p-2"
          aria-label="Close"
        >
          <X class="w-4 h-4" />
        </button>

        <div class="px-5 sm:px-8 pt-7 sm:pt-8 pb-6 sm:pb-7">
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
              @click="activeTab = 'login'"
              class="py-3 border-b-2 -mb-px transition-colors"
              :class="activeTab === 'login'
                ? 'border-white text-white font-semibold'
                : 'border-transparent text-white/55 hover:text-white'"
            >
              Sign In
            </button>
            <button
              type="button"
              @click="activeTab = 'register'"
              class="py-3 border-b-2 -mb-px transition-colors"
              :class="activeTab === 'register'
                ? 'border-white text-white font-semibold'
                : 'border-transparent text-white/55 hover:text-white'"
            >
              Create Account
            </button>
          </div>

          <!-- Sign In Form -->
          <form v-if="activeTab === 'login'" @submit.prevent="handleLogin" novalidate class="space-y-1.5">
            <div :data-error="Boolean(fieldErrors.email)">
              <label for="auth-login-email" class="block text-[10px] font-sans font-medium tracking-[0.22em] text-white/75 uppercase mb-1.5">
                Email Address
              </label>
              <div class="relative">
                <Mail class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="auth-login-email"
                  v-model="email"
                  name="email"
                  autocomplete="section-signin username"
                  type="email"
                  :aria-invalid="Boolean(fieldErrors.email)"
                  :aria-describedby="fieldErrors.email ? 'auth-login-email-msg' : undefined"
                  @blur="onFieldBlur('email', loginValidators.email)"
                  @input="errorMessage = ''; onFieldInput('email', loginValidators.email)"
                  placeholder="you@example.com"
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
              </div>
              <FormFieldMessage id="auth-login-email-msg" :error="fieldErrors.email" />
            </div>

            <div :data-error="Boolean(fieldErrors.password)">
              <label for="auth-login-password" class="block text-[10px] font-sans font-medium tracking-[0.22em] text-white/75 uppercase mb-1.5">
                Password
              </label>
              <div class="relative">
                <Lock class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="auth-login-password"
                  v-model="password"
                  name="password"
                  autocomplete="section-signin current-password"
                  type="password"
                  :aria-invalid="Boolean(fieldErrors.password)"
                  :aria-describedby="fieldErrors.password ? 'auth-login-password-msg' : undefined"
                  @blur="onFieldBlur('password', loginValidators.password)"
                  @input="errorMessage = ''; onFieldInput('password', loginValidators.password)"
                  placeholder="••••••••"
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
              </div>
              <FormFieldMessage id="auth-login-password-msg" :error="fieldErrors.password" />
            </div>

            <Transition name="alert-slide">
              <div v-if="errorMessage" role="alert" :data-error="true" class="p-3.5 rounded-none bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs flex items-start gap-2">
                <AlertCircle class="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{{ errorMessage }}</span>
              </div>
            </Transition>

            <div class="pt-1.5">
              <button
                type="submit"
                :disabled="isSubmitting"
                class="lux-btn w-full py-3 rounded-none bg-white text-obsidian-950 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-200 flex items-center justify-center gap-2 disabled:opacity-50"
                :aria-busy="isSubmitting"
              >
                <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
                <span>{{ isSubmitting ? 'Signing in...' : 'Sign In' }}</span>
                <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
              </button>
            </div>
          </form>

          <!-- Register Form -->
          <form v-else @submit.prevent="handleRegister" novalidate class="space-y-1">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-x-3 gap-y-1">
              <div :data-error="Boolean(fieldErrors.first_name)">
                <label for="auth-reg-first-name" class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">
                  First Name
                </label>
                <div class="relative">
                  <User class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                  <input
                    id="auth-reg-first-name"
                    :value="firstName"
                    name="firstName"
                    autocomplete="section-register given-name"
                    type="text"
                    maxlength="60"
                    :aria-invalid="Boolean(fieldErrors.first_name)"
                    :aria-describedby="fieldErrors.first_name ? 'auth-reg-first-name-msg' : undefined"
                    @blur="onFieldBlur('first_name', registerValidators.first_name)"
                    @input="sanitizeNameInput('first_name', $event)"
                    placeholder="First name"
                    class="w-full pl-10 pr-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                    :class="fieldErrors.first_name ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                  />
                </div>
                <FormFieldMessage id="auth-reg-first-name-msg" :error="fieldErrors.first_name" />
              </div>

              <div :data-error="Boolean(fieldErrors.last_name)">
                <label for="auth-reg-last-name" class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">
                  Last Name
                </label>
                <input
                  id="auth-reg-last-name"
                  :value="lastName"
                  name="lastName"
                  autocomplete="section-register family-name"
                  type="text"
                  maxlength="60"
                  :aria-invalid="Boolean(fieldErrors.last_name)"
                  :aria-describedby="fieldErrors.last_name ? 'auth-reg-last-name-msg' : undefined"
                  @blur="onFieldBlur('last_name', registerValidators.last_name)"
                  @input="sanitizeNameInput('last_name', $event)"
                  placeholder="Last name"
                  class="w-full px-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.last_name ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
                <FormFieldMessage id="auth-reg-last-name-msg" :error="fieldErrors.last_name" />
              </div>
            </div>

            <div :data-error="Boolean(fieldErrors.phone)">
              <label for="auth-reg-phone" class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">
                Phone Number
              </label>
              <div class="relative">
                <Phone class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="auth-reg-phone"
                  :value="formattedPhone"
                  name="phone"
                  autocomplete="section-register tel"
                  type="tel"
                  inputmode="numeric"
                  maxlength="13"
                  :aria-invalid="Boolean(fieldErrors.phone)"
                  :aria-describedby="fieldErrors.phone ? 'auth-reg-phone-msg' : undefined"
                  @blur="onFieldBlur('phone', registerValidators.phone)"
                  @input="handlePhoneInput"
                  placeholder="0909 404 1001"
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white font-mono text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.phone ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
              </div>
              <FormFieldMessage id="auth-reg-phone-msg" :error="fieldErrors.phone" />
            </div>

            <div :data-error="Boolean(fieldErrors.email)">
              <label for="auth-reg-email" class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">
                Email Address
              </label>
              <div class="relative">
                <Mail class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="auth-reg-email"
                  v-model="email"
                  name="email"
                  autocomplete="section-register email"
                  type="email"
                  :aria-invalid="Boolean(fieldErrors.email)"
                  :aria-describedby="fieldErrors.email ? 'auth-reg-email-msg' : undefined"
                  @blur="onFieldBlur('email', registerValidators.email)"
                  @input="errorMessage = ''; onFieldInput('email', registerValidators.email)"
                  placeholder="you@example.com"
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.email ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
              </div>
              <FormFieldMessage id="auth-reg-email-msg" :error="fieldErrors.email" />
            </div>

            <div :data-error="Boolean(fieldErrors.password)">
              <label for="auth-reg-password" class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">
                Password
              </label>
              <div class="relative">
                <Lock class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="auth-reg-password"
                  v-model="password"
                  name="password"
                  autocomplete="section-register new-password"
                  type="password"
                  :aria-invalid="Boolean(fieldErrors.password)"
                  :aria-describedby="fieldErrors.password ? 'auth-reg-password-msg' : undefined"
                  @blur="onFieldBlur('password', registerValidators.password)"
                  @input="errorMessage = ''; onFieldInput('password', registerValidators.password); onFieldInput('password_confirmation', registerValidators.password_confirmation)"
                  placeholder="At least 8 characters"
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.password ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
              </div>
              <FormFieldMessage id="auth-reg-password-msg" :error="fieldErrors.password" />
            </div>

            <div :data-error="Boolean(fieldErrors.password_confirmation)">
              <label for="auth-reg-password-confirm" class="block text-[10px] font-sans font-medium tracking-[0.2em] text-white/75 uppercase mb-1.5">
                Confirm Password
              </label>
              <div class="relative">
                <Lock class="w-4 h-4 text-white/45 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" aria-hidden="true" />
                <input
                  id="auth-reg-password-confirm"
                  v-model="passwordConfirmation"
                  name="passwordConfirmation"
                  autocomplete="section-register new-password"
                  type="password"
                  :aria-invalid="Boolean(fieldErrors.password_confirmation)"
                  :aria-describedby="fieldErrors.password_confirmation ? 'auth-reg-password-confirm-msg' : undefined"
                  @blur="onFieldBlur('password_confirmation', registerValidators.password_confirmation)"
                  @input="errorMessage = ''; onFieldInput('password_confirmation', registerValidators.password_confirmation)"
                  placeholder="Re-enter password"
                  class="w-full pl-10 pr-3.5 py-2.5 rounded-none bg-obsidian-950/90 border text-white text-base sm:text-sm placeholder:text-white/35 focus:outline-none transition-colors"
                  :class="fieldErrors.password_confirmation ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/70'"
                />
              </div>
              <FormFieldMessage id="auth-reg-password-confirm-msg" :error="fieldErrors.password_confirmation" />
            </div>

            <Transition name="alert-slide">
              <div v-if="errorMessage" role="alert" :data-error="true" class="p-3.5 rounded-none bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs flex items-start gap-2">
                <AlertCircle class="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{{ errorMessage }}</span>
              </div>
            </Transition>

            <div class="pt-1.5">
              <button
                type="submit"
                :disabled="isSubmitting"
                class="lux-btn w-full py-3 rounded-none bg-white text-obsidian-950 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-200 flex items-center justify-center gap-2 disabled:opacity-50"
                :aria-busy="isSubmitting"
              >
                <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
                <span>{{ isSubmitting ? 'Creating account...' : 'Create Account' }}</span>
                <ArrowRight v-if="!isSubmitting" class="w-4 h-4" />
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  </Transition>
</template>
