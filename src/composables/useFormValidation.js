import { ref } from 'vue'

// Shared format helpers so every form gives clear, consistent feedback
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PERSON_NAME_REGEX = /^[\p{L}\s.'-]+$/u

export const isValidEmail = (value) => EMAIL_REGEX.test(String(value || '').trim())

export const isValidPersonName = (value, minLetters = 1) => {
  const trimmed = String(value || '').trim()
  if (!trimmed || !PERSON_NAME_REGEX.test(trimmed)) return false
  return (trimmed.match(/\p{L}/gu) || []).length >= minLetters
}

export const isValidPhone = (value) => {
  const trimmed = String(value || '').trim()
  if (!trimmed) return false
  if (!/^[+\d\s().-]+$/.test(trimmed)) return false
  const digits = trimmed.replace(/\D/g, '')
  return digits.length >= 7 && digits.length <= 15
}

// Reusable form validation state:
// - Validates a field on blur (after the user leaves it)
// - Never nags while the user is typing in an untouched field
// - Clears a field's error immediately on input as soon as it becomes valid
// - Shows all remaining errors on submit and maps Laravel 422 server errors cleanly
export function useFormValidation() {
  const touched = ref({})
  const fieldErrors = ref({})

  const setFieldError = (field, message) => {
    if (message) {
      fieldErrors.value = { ...fieldErrors.value, [field]: message }
    } else if (fieldErrors.value[field]) {
      const next = { ...fieldErrors.value }
      delete next[field]
      fieldErrors.value = next
    }
  }

  const clearFieldError = (field) => {
    setFieldError(field, '')
  }

  const runValidator = (field, validator) => {
    const message = typeof validator === 'function' ? validator() : ''
    setFieldError(field, message || '')
    return !message
  }

  const onFieldBlur = (field, validator) => {
    touched.value = { ...touched.value, [field]: true }
    return runValidator(field, validator)
  }

  const onFieldInput = (field, validator) => {
    if (!touched.value[field] && !fieldErrors.value[field]) return true
    return runValidator(field, validator)
  }

  const validateAll = (validators) => {
    const nextTouched = { ...touched.value }
    const nextErrors = {}
    let isValid = true

    for (const [field, validator] of Object.entries(validators)) {
      nextTouched[field] = true
      const message = typeof validator === 'function' ? validator() : ''
      if (message) {
        nextErrors[field] = message
        isValid = false
      }
    }

    touched.value = nextTouched
    fieldErrors.value = nextErrors
    return isValid
  }

  const applyServerErrors = (err, fallback, knownFields = null) => {
    const serverErrors = err?.response?.data?.errors
    if (serverErrors && typeof serverErrors === 'object') {
      const nextErrors = { ...fieldErrors.value }
      const nextTouched = { ...touched.value }
      let formError = ''

      for (const [key, messages] of Object.entries(serverErrors)) {
        const msg = Array.isArray(messages) ? messages[0] : messages
        if (!msg) continue
        if (!knownFields || knownFields.includes(key)) {
          nextErrors[key] = msg
          nextTouched[key] = true
        } else if (!formError) {
          formError = msg
        }
      }

      fieldErrors.value = nextErrors
      touched.value = nextTouched
      return { formError, hasFieldErrors: Object.keys(nextErrors).length > 0 }
    }

    return {
      formError: err?.response?.data?.message || fallback,
      hasFieldErrors: false,
    }
  }

  const resetValidation = () => {
    touched.value = {}
    fieldErrors.value = {}
  }

  return {
    touched,
    fieldErrors,
    setFieldError,
    clearFieldError,
    onFieldBlur,
    onFieldInput,
    validateAll,
    applyServerErrors,
    resetValidation,
  }
}
