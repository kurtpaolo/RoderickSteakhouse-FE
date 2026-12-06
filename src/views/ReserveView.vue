<script setup>
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { Loader2, Calendar, Users, UtensilsCrossed, ShieldCheck, CheckCircle2, ArrowLeft, Plus, Minus, Trash2, X } from 'lucide-vue-next'
import api from '../composables/useApi'
import { reservationPricing } from '../utils/reservationPricing'
import { restaurantDate } from '../utils/restaurantDate'
import { useAuth } from '../composables/useAuth'
import { usePublicData } from '../composables/usePublicData'
import { prepareImageForUpload } from '../utils/imageUpload'
import { scrollToFirstError } from '../utils/formScroll'
import GcashInstructions from '../components/reservation/GcashInstructions.vue'
import LuxSelect from '../components/ui/LuxSelect.vue'

const donenessOptions = ['Rare', 'Medium-Rare', 'Medium', 'Medium-Well', 'Well-Done'].map(t => ({ value: t, label: t }))

const emit = defineEmits(['open-auth', 'view-bookings', 'confirmed'])

const route = useRoute()
const router = useRouter()
const { isAuthenticated, isStaffOrAdmin, role, logout } = useAuth()
const { categories, diningAreas, menuItems, menuLoaded, areasLoaded, loadBootstrap } = usePublicData()

// 4-step onboarding: 1 = Table & Schedule, 2 = Food (Optional), 3 = Payment, 4 = Confirmation
const currentStep = ref(1)
const formContainerRef = ref(null)
const availabilitySlots = ref([])
const isLoadingInit = ref(!areasLoaded.value && diningAreas.value.length === 0)
const isCheckingSlots = ref(false)
const slotError = ref('')
const isSubmitting = ref(false)
const isPreparingProof = ref(false)
const errorMessage = ref('')
const fieldErrors = ref({})
const createdBooking = ref(null)
const heldBooking = ref(null)
const preparingHold = ref(false)
const actualPaymentAmount = ref('')
const holdKey = ref(crypto.randomUUID())
const submissionKey = ref(crypto.randomUUID())
const waitingForAuthToSubmit = ref(false)

const clearFieldError = (field) => {
  if (fieldErrors.value[field]) {
    delete fieldErrors.value[field]
  }
}

// Step 1 state: local calendar date (avoids UTC midnight date shift in UTC+8)
const todayStr = restaurantDate()
const selectedAreaId = ref(null)
const selectedDate = ref(todayStr)
const selectedSlot = ref('')
const guestCount = ref(null)
const specialRequests = ref('')
const SPECIAL_REQUESTS_LIMIT = 140
const specialRequestsRef = ref(null)
const GUEST_COUNT_OPTIONS = Array.from({ length: 20 }, (_, i) => i + 1)

const resizeSpecialRequests = () => {
  const el = specialRequestsRef.value
  if (!el) return
  requestAnimationFrame(() => {
    el.style.height = 'auto'
    el.style.height = `${el.scrollHeight}px`
  })
}

watch(currentStep, async (step) => {
  if (step === 1) {
    await nextTick()
    resizeSpecialRequests()
  }
})

// Step 2 state: kiosk-style item configurator -> optional pre-order receipt
const selectedItems = ref([])
const draftItem = ref(null)
const showAllSummaryItems = ref(false)
const SUMMARY_PREVIEW_LIMIT = 4
const activeCategoryFilter = ref(null)
const isLoadingMenu = ref(false)
const brokenDishImages = ref({})

const markBrokenDish = (dish) => {
  brokenDishImages.value[dish.id] = dish.image_url
}

const isSteakCategory = (categoryId) => {
  const cat = categories.value.find(c => c.id === categoryId)
  if (!cat) return categoryId === 1
  return cat.name.toLowerCase().includes('steak')
}

const getDishById = (dishId) => menuItems.value.find(m => m.id === dishId) || null

const isDishSoldOut = (dish) => {
  return dish?.in_stock === false || (dish?.stock_remaining !== null && dish?.stock_remaining !== undefined && Number(dish.stock_remaining) <= 0)
}

const getDishStockLimit = (dishOrId) => {
  const dish = typeof dishOrId === 'object' && dishOrId !== null ? dishOrId : getDishById(dishOrId)
  if (!dish || dish.stock_remaining === null || dish.stock_remaining === undefined) return 10
  return Math.max(0, Math.min(10, Number(dish.stock_remaining)))
}

const getDishOrderQuantity = (dishId) => {
  return selectedItems.value
    .filter(i => i.menu_item_id === dishId)
    .reduce((sum, i) => sum + Number(i.quantity || 1), 0)
}

const getDishAvailableToAdd = (dishId) => {
  return Math.max(0, getDishStockLimit(dishId) - getDishOrderQuantity(dishId))
}

const selectDishForConfig = (dish) => {
  if (isDishSoldOut(dish) || getDishAvailableToAdd(dish.id) <= 0) {
    return
  }

  if (draftItem.value?.menu_item_id === dish.id) {
    draftItem.value = null
    return
  }

  fieldErrors.value.stock = ''
  draftItem.value = {
    menu_item_id: dish.id,
    name: dish.name,
    category_id: dish.category_id,
    price: Number(dish.price),
    quantity: 1,
    cooking_preference: isSteakCategory(dish.category_id) ? 'Medium-Rare' : null,
    special_instructions: '',
  }
}

const adjustDraftQuantity = (delta) => {
  if (!draftItem.value) return
  const maxAddable = getDishAvailableToAdd(draftItem.value.menu_item_id)
  if (maxAddable <= 0) {
    draftItem.value = null
    return
  }
  const next = Number(draftItem.value.quantity || 1) + delta
  draftItem.value.quantity = Math.max(1, Math.min(maxAddable, next))
}

const confirmAddItem = () => {
  if (!draftItem.value) return
  const item = draftItem.value
  const addQty = Math.min(Number(item.quantity || 1), getDishAvailableToAdd(item.menu_item_id))
  if (addQty <= 0) {
    draftItem.value = null
    return
  }

  const normalizedNote = (item.special_instructions || '').trim()
  const pref = item.cooking_preference || null

  const existing = selectedItems.value.find(i =>
    i.menu_item_id === item.menu_item_id &&
    (i.cooking_preference || null) === pref &&
    (i.special_instructions || '').trim() === normalizedNote
  )

  if (existing) {
    existing.quantity = Number(existing.quantity || 1) + addQty
  } else {
    selectedItems.value.push({
      lineKey: `${item.menu_item_id}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      menu_item_id: item.menu_item_id,
      name: item.name,
      category_id: item.category_id,
      price: Number(item.price),
      quantity: addQty,
      cooking_preference: pref,
      special_instructions: normalizedNote,
    })
  }

  draftItem.value = null
}

const adjustQuantity = (entry, delta) => {
  const next = Number(entry.quantity || 1) + delta
  if (next < 1) {
    selectedItems.value = selectedItems.value.filter(i => i.lineKey !== entry.lineKey)
    return
  }
  if (delta > 0) {
    const headroom = getDishAvailableToAdd(entry.menu_item_id)
    if (headroom <= 0) return
    entry.quantity = Number(entry.quantity || 1) + Math.min(delta, headroom)
    return
  }
  entry.quantity = next
}

// Step 3 state: payment
const paymentMethod = ref('gcash')
const paymentMethodNotice = ref('')
const paymentReferenceNo = ref('')
const proofFile = ref(null)
const proofPreviewUrl = ref(null)
const proofPreviewIsPdf = ref(false)
const showProofPreviewModal = ref(false)

const setProofPreview = (file) => {
  showProofPreviewModal.value = false
  if (proofPreviewUrl.value) {
    URL.revokeObjectURL(proofPreviewUrl.value)
    proofPreviewUrl.value = null
  }
  proofPreviewIsPdf.value = false
  if (!file) return

  const isPdf = file.type === 'application/pdf' || /\.pdf$/i.test(file.name || '')
  if (file.type?.startsWith('image/') || isPdf) {
    proofPreviewUrl.value = URL.createObjectURL(file)
    proofPreviewIsPdf.value = isPdf
  }
}

const paymentMethods = [
  { id: 'gcash', label: 'GCash', available: true },
  { id: 'maya', label: 'Maya', available: false },
  { id: 'bank_transfer', label: 'Bank', available: false },
  { id: 'card', label: 'Card', available: false },
]

const selectPaymentMethod = (method) => {
  if (!method.available) {
    paymentMethodNotice.value = `${method.label} is not available for now. Please pay via GCash.`
    return
  }
  paymentMethodNotice.value = ''
  paymentMethod.value = method.id
}

const applyDishQueryParam = () => {
  const rawDish = Number(route.query.dish)
  if (!rawDish) return
  const match = menuItems.value.find(m => m.id === rawDish)
  if (match) {
    activeCategoryFilter.value = match.category_id
    if (
      !isDishSoldOut(match) &&
      getDishAvailableToAdd(match.id) > 0 &&
      draftItem.value?.menu_item_id !== match.id &&
      getDishOrderQuantity(match.id) === 0
    ) {
      selectDishForConfig(match)
    }
  }
}

const ensureMenuLoaded = async (force = false) => {
  if (!force && menuLoaded.value && menuItems.value.length > 0) return
  isLoadingMenu.value = true
  try {
    await loadBootstrap(true)
  } catch {
    // Keep existing state; Step 2 shows inline reload control if menu stays empty
  } finally {
    isLoadingMenu.value = false
  }
}

const loadInitialData = async () => {
  if (!menuLoaded.value || !areasLoaded.value || menuItems.value.length === 0) {
    isLoadingInit.value = !areasLoaded.value
    errorMessage.value = ''
    try {
      await loadBootstrap(!menuLoaded.value || !areasLoaded.value || menuItems.value.length === 0)
    } catch {
      errorMessage.value = 'Unable to load dining zones right now.'
    } finally {
      isLoadingInit.value = false
    }
  }
  applyDishQueryParam()
}

let slotRequestVersion = 0
const checkSlots = async () => {
  const requestVersion = ++slotRequestVersion
  if (!selectedAreaId.value || !selectedDate.value || !guestCount.value) {
    availabilitySlots.value = []
    selectedSlot.value = ''
    isCheckingSlots.value = false
    slotError.value = ''
    return
  }

  isCheckingSlots.value = true
  slotError.value = ''
  try {
    const response = await api.get('/reservations/availability', {
      params: {
        date: selectedDate.value,
        dining_area_id: selectedAreaId.value,
        guest_count: guestCount.value,
      },
    })
    if (requestVersion !== slotRequestVersion) return
    availabilitySlots.value = response.data.data.slots || []
    if (!availabilitySlots.value.some(s => s.time_slot === selectedSlot.value && s.is_available)) {
      selectedSlot.value = ''
    }
  } catch (err) {
    if (requestVersion !== slotRequestVersion) return
    availabilitySlots.value = []
    selectedSlot.value = ''
    slotError.value = err?.response?.data?.message || 'Unable to check table availability right now.'
  } finally {
    if (requestVersion === slotRequestVersion) isCheckingSlots.value = false
  }
}

onMounted(() => {
  loadInitialData()
  if (!isAuthenticated.value) {
    emit('open-auth')
  }
})

onBeforeUnmount(() => {
  setProofPreview(null)
})

watch(categories, (cats) => {
  if (!cats || cats.length === 0) return
  if (!cats.some(c => Number(c.id) === Number(activeCategoryFilter.value))) {
    activeCategoryFilter.value = cats[0].id
  }
}, { immediate: true })

watch(() => route.query.dish, () => {
  applyDishQueryParam()
})

watch([selectedAreaId, selectedDate, guestCount, selectedSlot, selectedItems, proofFile], () => { submissionKey.value = crypto.randomUUID() }, { deep: true })

watch([selectedAreaId, selectedDate, guestCount], () => {
  selectedSlot.value = ''
  checkSlots()
})

watch(isAuthenticated, (authed) => {
  if (authed && waitingForAuthToSubmit.value) {
    waitingForAuthToSubmit.value = false
  }
})

const selectedArea = computed(() => {
  return diningAreas.value.find(a => a.id === selectedAreaId.value) || null
})

const isGuestCountSupported = (count, area = selectedArea.value) => {
  if (!area) return true
  if (!area.active_tables_count) return false
  if (Array.isArray(area.capacity_ranges) && area.capacity_ranges.length > 0) {
    return area.capacity_ranges.some(r => count >= Number(r.min) && count <= Number(r.max))
  }
  if (area.max_capacity != null) {
    const min = Number(area.min_capacity ?? 1)
    return count >= min && count <= Number(area.max_capacity)
  }
  return true
}

const guestCountOptions = computed(() => {
  const area = selectedArea.value
  const maxCap = area?.max_capacity ? Number(area.max_capacity) : null

  return GUEST_COUNT_OPTIONS
    .filter(count => !maxCap || count <= maxCap)
    .map(count => ({
      value: count,
      label: count === 1 ? '1 Guest' : `${count} Guests`,
      disabled: area ? !isGuestCountSupported(count, area) : false,
    }))
})

const requiredDeposit = computed(() => {
  return selectedArea.value?.required_table_deposit ?? 1000
})

const filteredMenuDishes = computed(() => {
  const targetCatId = Number(activeCategoryFilter.value ?? categories.value[0]?.id)
  if (!targetCatId) return []
  return menuItems.value.filter(m => Number(m.category_id) === targetCatId)
})

const totalOrderItemsCount = computed(() => {
  return selectedItems.value.reduce((sum, item) => sum + Number(item.quantity || 1), 0)
})

const mealTotalAmount = computed(() => {
  return selectedItems.value.reduce((sum, item) => sum + (Number(item.price) * Number(item.quantity || 1)), 0)
})

const mealDepositAmount = computed(() => heldBooking.value ? Number(heldBooking.value.meal_deposit_amount) : reservationPricing(mealTotalAmount.value, requiredDeposit.value).additionalPreorder)

const totalInitialPayment = computed(() => {
  return heldBooking.value ? Number(heldBooking.value.total_amount) : Number(requiredDeposit.value) + Number(mealDepositAmount.value)
})

const selectedSlotDisplay = computed(() => {
  const found = availabilitySlots.value.find(s => s.time_slot === selectedSlot.value)
  return found ? found.display_time : ''
})

const selectDiningArea = (area) => {
  if (!area || !area.active_tables_count) return
  if (selectedAreaId.value !== area.id) guestCount.value = null
  selectedAreaId.value = area.id
  selectedSlot.value = ''
  clearFieldError('dining_area_id')
  clearFieldError('time_slot')

  clearFieldError('guest_count')
}

const scrollFormError = async () => {
  await nextTick()
  scrollToFirstError(formContainerRef.value)
}

const goToStep2 = async () => {
  fieldErrors.value = {}
  if (!selectedAreaId.value) {
    fieldErrors.value.dining_area_id = 'Please choose a dining zone.'
  }
  if (!selectedDate.value) {
    fieldErrors.value.reservation_date = 'Please choose a dining date.'
  }
  if (!guestCount.value || !isGuestCountSupported(Number(guestCount.value), selectedArea.value || {})) {
    fieldErrors.value.guest_count = 'Please choose a guest count for this dining zone.'
  }
  if (selectedAreaId.value && !selectedSlot.value) {
    fieldErrors.value.time_slot = 'Please choose an open seating time slot.'
  }
  if (Object.keys(fieldErrors.value).length > 0) {
    await scrollFormError()
    return
  }

  if (menuItems.value.length === 0) {
    ensureMenuLoaded(true)
  }
  currentStep.value = 2
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const goToStep3 = async () => {
  if (preparingHold.value) return
  if (!isAuthenticated.value) { emit('open-auth'); return }
  fieldErrors.value = {}; draftItem.value = null; preparingHold.value = true
  try {
    await loadBootstrap(true)
    for (const item of selectedItems.value) {
      const current = getDishById(item.menu_item_id)
      if (!current || !current.is_available || Number(current.stock_remaining) < getDishOrderQuantity(item.menu_item_id)) throw new Error('A selected dish is no longer available. Update your preorder before paying.')
      item.price = Number(current.price)
    }
    const response = await api.post('/reservations', {
      hold_only: true, dining_area_id: selectedAreaId.value, reservation_date: selectedDate.value,
      time_slot: selectedSlot.value, guest_count: guestCount.value, special_requests: specialRequests.value || null,
      amount: Number(requiredDeposit.value) + Number(mealDepositAmount.value), payment_method: 'gcash',
      preordered_items: selectedItems.value.map(item => ({ menu_item_id: item.menu_item_id, quantity: item.quantity, cooking_preference: item.cooking_preference || null, special_instructions: item.special_instructions || null })),
    }, { headers: { 'Idempotency-Key': holdKey.value } })
    heldBooking.value = response.data.data
    actualPaymentAmount.value = String(heldBooking.value.total_amount)
    currentStep.value = 3
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) { fieldErrors.value.stock = err?.response?.data?.message || err.message || 'Unable to hold your table. Refresh and try again before paying.' }
  finally { preparingHold.value = false }
}

const restartCheckout = async () => {
  preparingHold.value = true
  try {
    if (heldBooking.value) await api.post(`/reservations/${heldBooking.value.reservation_code}/release-hold`)
    heldBooking.value = null; holdKey.value = crypto.randomUUID(); submissionKey.value = crypto.randomUUID()
    await loadBootstrap(true)
    currentStep.value = 2
  } catch (err) { fieldErrors.value.submit = err?.response?.data?.message || 'Unable to release the hold. Check My Bookings before starting again.' }
  finally { preparingHold.value = false }
}

const handleFileChange = async (event) => {
  const raw = event.target.files?.[0]
  if (!raw) {
    proofFile.value = null
    setProofPreview(null)
    return
  }

  isPreparingProof.value = true
  clearFieldError('proof_file')
  clearFieldError('submit')
  try {
    proofFile.value = await prepareImageForUpload(raw, {
      allowPdf: true,
      maxDimension: 1400,
      quality: 0.85,
      maxBytes: 4 * 1024 * 1024,
    })
    setProofPreview(proofFile.value)
  } catch (err) {
    proofFile.value = null
    setProofPreview(null)
    event.target.value = ''
    fieldErrors.value.proof_file = err.message
  } finally {
    isPreparingProof.value = false
  }
}

const handleConfirmPayment = async () => {
  fieldErrors.value = {}
  if (!isAuthenticated.value) {
    waitingForAuthToSubmit.value = true
    emit('open-auth')
    return
  }
  if (!paymentReferenceNo.value.trim()) { fieldErrors.value.payment_reference_no = 'Enter the GCash transfer reference.'; await scrollFormError(); return }
  if (Number(actualPaymentAmount.value) < 0.01) { fieldErrors.value.submit = 'Enter the actual amount transferred.'; await scrollFormError(); return }
  if (!proofFile.value) {
    fieldErrors.value.proof_file = 'Please attach your GCash payment screenshot.'
    await scrollFormError()
    return
  }

  isSubmitting.value = true
  try {
    if (!heldBooking.value) throw new Error('Create a table hold before paying.')
    const formData = new FormData()
    formData.append('payment_type', Number(heldBooking.value.meal_deposit_amount) > 0 ? 'meal_preorder' : 'table_deposit')
    formData.append('payment_method', 'gcash')
    formData.append('payment_reference_no', paymentReferenceNo.value.trim())
    formData.append('amount', String(actualPaymentAmount.value))
    formData.append('proof_file', proofFile.value)
    await api.post(`/reservations/${heldBooking.value.reservation_code}/payments`, formData, { headers: { 'Idempotency-Key': submissionKey.value } })
    const response = await api.get(`/reservations/${heldBooking.value.reservation_code}`)
    createdBooking.value = response.data.data
    emit('confirmed', createdBooking.value)
    loadBootstrap(true).catch(() => {})
    currentStep.value = 4
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) {
    if (err?.response?.status === 401) {
      await logout()
      return
    }
    const serverMessage = err?.response?.data?.message || ''
    const errors = err?.response?.data?.errors
    const isStockRaceError =
      err?.response?.status === 422 &&
      !errors &&
      /(sold out|remaining|stock|no longer available)/i.test(serverMessage)

    if (isStockRaceError) {
      try {
        await loadBootstrap(true)
      } catch {
        // Ignore refresh error; still show updated message
      }
      // Trim or prune pre-order lines to match live remaining stock
      const remainingBudget = new Map()
      for (const dish of menuItems.value) {
        remainingBudget.set(dish.id, dish.is_available === false ? 0 : getDishStockLimit(dish))
      }
      selectedItems.value = selectedItems.value.reduce((acc, entry) => {
        const left = remainingBudget.has(entry.menu_item_id)
          ? remainingBudget.get(entry.menu_item_id)
          : 0
        if (left <= 0) return acc
        const keptQty = Math.min(Number(entry.quantity || 1), left)
        remainingBudget.set(entry.menu_item_id, left - keptQty)
        acc.push({ ...entry, quantity: keptQty })
        return acc
      }, [])
      draftItem.value = null
      fieldErrors.value.stock = serverMessage || 'Inventory updated because another guest just reserved the last portion.'
      currentStep.value = 2
      await scrollFormError()
      return
    }

    if (errors) {
      for (const [key, messages] of Object.entries(errors)) {
        if (messages?.[0]) fieldErrors.value[key] = messages[0]
      }
      if (fieldErrors.value.dining_area_id || fieldErrors.value.reservation_date || fieldErrors.value.time_slot) {
        currentStep.value = 1
      } else if (!fieldErrors.value.proof_file && !fieldErrors.value.payment_reference_no) {
        const firstKey = Object.keys(errors)[0]
        fieldErrors.value.submit = errors[firstKey]?.[0] || 'Validation failed.'
      }
    } else {
      fieldErrors.value.submit = serverMessage || 'Unable to submit reservation.'
    }
    await scrollFormError()
  } finally {
    isSubmitting.value = false
  }
}

const resetBooking = () => {
  heldBooking.value = null; actualPaymentAmount.value = ''; holdKey.value = crypto.randomUUID()
  submissionKey.value = crypto.randomUUID()
  currentStep.value = 1
  selectedAreaId.value = null
  guestCount.value = null
  selectedSlot.value = ''
  selectedItems.value = []
  draftItem.value = null
  showAllSummaryItems.value = false
  activeCategoryFilter.value = categories.value[0]?.id ?? null
  specialRequests.value = ''
  createdBooking.value = null
  proofFile.value = null
  setProofPreview(null)
  paymentReferenceNo.value = ''
  errorMessage.value = ''
  fieldErrors.value = {}
  availabilitySlots.value = []
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory pb-24">
    <section class="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 pt-8 sm:pt-10">
      <!-- Editorial Header & Step Strip -->
      <div class="mb-7 flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-ivory/10">
        <div>
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-ivory/50">Table Reservation</p>
          <h1 class="font-bacasime text-2xl sm:text-3xl tracking-[0.14em] text-ivory uppercase leading-none mt-1.5">
            Reserve Your Table
          </h1>
        </div>
        <div v-if="isAuthenticated && !isStaffOrAdmin" class="flex flex-wrap items-center gap-2.5 sm:gap-3.5 text-[10px] font-sans uppercase tracking-[0.2em]">
          <span :class="currentStep >= 1 ? 'text-ivory font-semibold' : 'text-ivory/35'">1. Table</span>
          <span class="text-ivory/25">/</span>
          <span :class="currentStep >= 2 ? 'text-ivory font-semibold' : 'text-ivory/35'">2. Food (Optional)</span>
          <span class="text-ivory/25">/</span>
          <span :class="currentStep >= 3 ? 'text-ivory font-semibold' : 'text-ivory/35'">3. Payment</span>
          <span class="text-ivory/25">/</span>
          <span :class="currentStep === 4 ? 'text-brass-300 font-semibold' : 'text-ivory/35'">4. Confirmation</span>
        </div>
      </div>
      <div v-if="errorMessage" class="mb-6 p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
        {{ errorMessage }}
      </div>

      <!-- Sign-in Required Gate before Onboarding -->
      <div v-if="isStaffOrAdmin" role="dialog" aria-modal="true" aria-labelledby="customer-account-title" class="max-w-lg mx-auto my-10 border border-ivory/20 bg-obsidian-900 p-7 sm:p-9 space-y-5">
        <h2 id="customer-account-title" class="font-bacasime text-2xl text-ivory">A customer account is required</h2>
        <p class="font-alegreya text-base text-ivory/75">You're currently signed in with {{ role === 'admin' ? 'an admin' : 'a staff' }} account. Sign in with a customer account to reserve a table.</p>
        <div class="flex gap-3">
          <button type="button" @click="router.push('/')" class="flex-1 min-h-11 border border-ivory/30 px-4 py-3 text-sm hover:border-ivory/70">Back</button>
          <button type="button" @click="logout()" class="flex-1 min-h-11 bg-ivory text-obsidian-950 px-4 py-3 text-sm hover:bg-brass-300">Sign Out</button>
        </div>
      </div>
      <div v-else-if="!isAuthenticated" class="max-w-lg mx-auto my-8 bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>
        <div class="p-8 sm:p-10 text-center space-y-5">
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-ivory/50">Patron Access</p>
          <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.12em] uppercase text-ivory">Sign In or Create an Account</h2>
          <p class="font-alegreya text-sm text-ivory/65 leading-relaxed">
            Please sign in or register first so your table reservation, payment proof, and digital receipt are linked to your account.
          </p>
          <div class="pt-2 flex flex-wrap justify-center gap-3">
            <button
              @click="emit('open-auth')"
              class="px-6 py-3 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all"
            >
              Sign In / Register
            </button>
            <button
              @click="router.push('/menu')"
              class="px-5 py-3 border border-ivory/25 text-ivory/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/65 hover:text-ivory transition-colors"
            >
              Browse Menu
            </button>
          </div>
        </div>
      </div>

      <!-- Loading Skeleton -->
      <div v-else-if="isLoadingInit" class="grid grid-cols-1 lg:grid-cols-12 gap-8 animate-pulse">
        <div class="lg:col-span-8 p-6 bg-obsidian-900 border border-ivory/15 space-y-6">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div class="h-20 bg-obsidian-950"></div>
            <div class="h-20 bg-obsidian-950"></div>
            <div class="h-20 bg-obsidian-950"></div>
            <div class="h-20 bg-obsidian-950"></div>
          </div>
          <div class="grid grid-cols-2 gap-4">
            <div class="h-10 bg-obsidian-950"></div>
            <div class="h-10 bg-obsidian-950"></div>
          </div>
        </div>
        <div class="lg:col-span-4 h-56 bg-obsidian-900 border border-ivory/15"></div>
      </div>

      <!-- Step 4: Confirmation -->
      <div v-else-if="currentStep === 4" class="max-w-xl mx-auto my-6 bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>
        <div class="p-8 sm:p-10 text-center space-y-5">
          <div class="w-14 h-14 mx-auto bg-emerald-500/10 border border-emerald-500/35 flex items-center justify-center text-emerald-300">
            <CheckCircle2 class="w-7 h-7" />
          </div>
          <div>
            <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-ivory/50">Submitted for Verification</p>
            <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.12em] uppercase text-ivory mt-1.5">Reservation Received</h2>
            <p v-if="createdBooking" class="font-mono text-sm text-brass-300 mt-2">
              Booking Code: {{ createdBooking.reservation_code }}
            </p>
          </div>
          <p class="font-alegreya text-sm text-ivory/65 leading-relaxed">
            {{ createdBooking?.status === 'cancelled' ? 'Your proof was recorded, but the hold expired. Contact the restaurant for reconciliation, a refund, or a new reservation.' : 'Your payment proof was received. Staff will verify the transfer before confirming your table.' }}
          </p>
          <div class="pt-3 flex flex-wrap justify-center gap-3">
            <button
              @click="emit('view-bookings')"
              class="px-5 py-2.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 transition-all"
            >
              View My Bookings
            </button>
            <button
              @click="resetBooking"
              class="px-5 py-2.5 border border-ivory/25 text-ivory/85 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/65 hover:text-ivory transition-colors"
            >
              Book Another Table
            </button>
            <button
              @click="router.push('/menu')"
              class="px-5 py-2.5 border border-ivory/15 text-ivory/65 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/50 hover:text-ivory transition-colors"
            >
              Back to Menu
            </button>
          </div>
        </div>
      </div>

      <!-- Steps 1, 2, 3 -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div ref="formContainerRef" class="lg:col-span-8 p-6 sm:p-8 bg-obsidian-900 border border-ivory/15 shadow-2xl space-y-6">
          <!-- STEP 1: Table, Dining Date, Guest Count & Time Slot -->
          <template v-if="currentStep === 1">
            <div class="pb-4 border-b border-ivory/10">
              <h2 class="font-bacasime text-xl sm:text-2xl tracking-[0.1em] uppercase text-ivory">Choose Your Table &amp; Schedule</h2>
              <p class="font-alegreya text-sm text-ivory/60 mt-1">Select a dining zone, date, and party size to view open seating times.</p>
            </div>

            <div data-field="dining_area_id" :data-error="Boolean(fieldErrors.dining_area_id)" class="scroll-mt-28">
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-2.5">
                Dining Zone
              </label>
              <div
                class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 transition-all"
                :class="fieldErrors.dining_area_id ? 'p-2 -m-2 border border-rose-500/70 bg-rose-950/15' : ''"
              >
                <button
                  v-for="area in diningAreas"
                  :key="area.id"
                  type="button"
                  :disabled="!area.active_tables_count"
                  @click="selectDiningArea(area)"
                  class="text-left px-4 py-3 border transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                  :class="selectedAreaId === area.id
                    ? 'bg-ivory/10 border-brass-300'
                    : fieldErrors.dining_area_id
                      ? 'bg-obsidian-950 border-rose-500/40 hover:border-ivory/40'
                      : 'bg-obsidian-950 border-ivory/15 hover:border-ivory/40'"
                >
                  <div class="font-alegreya text-[16px] text-ivory leading-tight truncate">
                    {{ area.name }}
                  </div>
                  <div class="mt-1.5 flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span class="text-brass-300">
                      ₱{{ Number(area.required_table_deposit).toLocaleString() }} table charge
                    </span>
                    <span :class="area.active_tables_count && area.max_capacity ? 'text-emerald-300' : 'text-ivory/40'">
                      {{ area.active_tables_count && area.max_capacity ? `Max ${area.max_capacity} seats` : 'Unavailable' }}
                    </span>
                  </div>
                </button>
              </div>
              <p v-if="fieldErrors.dining_area_id" class="mt-1.5 text-[11px] text-rose-400">
                {{ fieldErrors.dining_area_id }}
              </p>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div data-field="reservation_date" :data-error="Boolean(fieldErrors.reservation_date)" class="scroll-mt-28">
                <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                  Dining Date
                </label>
                <input
                  v-model="selectedDate"
                  :min="todayStr"
                  type="date"
                  @input="clearFieldError('reservation_date')"
                  class="w-full bg-obsidian-950 border px-3 py-2.5 text-base sm:text-xs font-mono text-ivory focus:outline-none transition-colors"
                  :class="fieldErrors.reservation_date ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
                />
                <p v-if="fieldErrors.reservation_date" class="mt-1 text-[11px] text-rose-400">
                  {{ fieldErrors.reservation_date }}
                </p>
              </div>
              <div data-field="guest_count" :data-error="Boolean(fieldErrors.guest_count)">
                <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                  Guest Count
                </label>
                <LuxSelect
                  v-model="guestCount"
                  placeholder="Choose"
                  aria-label="Guest Count"
                  :disabled="!selectedAreaId"
                  :error="Boolean(fieldErrors.guest_count)"
                  @change="clearFieldError('guest_count')"
                  :options="guestCountOptions.map(opt => ({
                    value: opt.value,
                    label: opt.disabled ? `${opt.label} (Unavailable)` : opt.label,
                    disabled: opt.disabled,
                  }))"
                  trigger-class="py-2.5 text-base sm:text-xs"
                />
                <p v-if="fieldErrors.guest_count" class="text-xs text-rose-300 mt-2">{{ fieldErrors.guest_count }}</p>
              </div>
            </div>

            <div data-field="time_slot" :data-error="Boolean(fieldErrors.time_slot)" class="scroll-mt-28">
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-2">
                Seating Time Slot
              </label>
              <div
                v-if="!selectedAreaId"
                class="p-3.5 bg-obsidian-950 border text-xs text-ivory/55"
                :class="fieldErrors.time_slot ? 'border-rose-500/70' : 'border-ivory/15'"
              >
                Select a dining zone above to check open seating slots.
              </div>
              <div v-else-if="!guestCount" class="p-3.5 border border-ivory/15 text-xs text-ivory/70">Choose a guest count to see open seating times.</div>
              <div v-else-if="isCheckingSlots" class="text-[11px] text-brass-300 font-mono inline-flex items-center gap-1.5">
                <Loader2 class="w-3.5 h-3.5 animate-spin" />
                <span>Checking open tables...</span>
              </div>
              <div v-else-if="slotError" class="text-[11px] text-rose-300 bg-rose-950/50 border border-rose-500/40 px-3 py-2">
                {{ slotError }}
              </div>
              <div
                v-else
                class="flex flex-wrap gap-2 transition-all"
                :class="fieldErrors.time_slot ? 'p-2 border border-rose-500/70 bg-rose-950/15' : ''"
              >
                <button
                  v-for="slot in availabilitySlots"
                  :key="slot.time_slot"
                  :disabled="!slot.is_available"
                  @click="selectedSlot = slot.time_slot; clearFieldError('time_slot')"
                  type="button"
                  class="px-4 py-2 text-xs font-mono transition-all border disabled:opacity-35 disabled:cursor-not-allowed"
                  :class="selectedSlot === slot.time_slot
                    ? 'bg-ivory/90 text-obsidian-950 font-semibold border-ivory/90'
                    : 'bg-obsidian-950 text-ivory/80 border-ivory/20 hover:border-ivory/60 hover:text-ivory'"
                >
                  {{ slot.display_time }} ({{ slot.remaining_tables }} left)
                </button>
              </div>
              <p v-if="fieldErrors.time_slot" class="mt-1.5 text-[11px] text-rose-400">
                {{ fieldErrors.time_slot }}
              </p>
            </div>

            <div>
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                Allergies / Special Requests (Optional)
              </label>
              <div class="relative">
                <textarea
                  ref="specialRequestsRef"
                  v-model="specialRequests"
                  :maxlength="SPECIAL_REQUESTS_LIMIT"
                  rows="1"
                  @input="resizeSpecialRequests"
                  placeholder="Allergies, anniversary celebration, or seating preference"
                  class="w-full resize-none overflow-hidden bg-obsidian-950 border border-ivory/20 px-3 py-2.5 pb-6 text-base sm:text-xs text-ivory leading-relaxed break-words focus:outline-none focus:border-ivory/70 placeholder:text-ivory/35 transition-colors"
                ></textarea>
                <span
                  class="pointer-events-none absolute bottom-2 right-3 text-[10px] font-mono"
                  :class="specialRequests.length >= SPECIAL_REQUESTS_LIMIT ? 'text-brass-300 font-semibold' : 'text-ivory/45'"
                >
                  {{ specialRequests.length }}/{{ SPECIAL_REQUESTS_LIMIT }}
                </span>
              </div>
            </div>
          </template>

          <!-- STEP 2: Optional Multi-Item Pre-Order (Kiosk Flow) -->
          <template v-else-if="currentStep === 2">
            <div class="flex items-center justify-between gap-4">
              <button
                @click="draftItem = null; currentStep = 1"
                type="button"
                class="font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft class="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
              <button
                v-if="selectedItems.length > 0"
                @click="selectedItems = []"
                type="button"
                class="text-[10px] font-sans uppercase tracking-[0.18em] text-brass-300 hover:text-brass-200 underline flex-shrink-0"
              >
                Clear All ({{ totalOrderItemsCount }})
              </button>
            </div>

            <div class="pb-4 border-b border-ivory/10">
              <h2 class="font-bacasime text-xl sm:text-2xl tracking-[0.1em] uppercase text-ivory">Pre-Order Dishes &amp; Drinks (Optional)</h2>
              <p class="font-alegreya text-sm text-ivory/60 mt-1">Select a dish to customize notes and doneness, then add it to your table order.</p>
            </div>

            <div
              v-if="fieldErrors.stock"
              data-field="stock"
              data-error="true"
              class="scroll-mt-28 p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs"
            >
              {{ fieldErrors.stock }}
            </div>

            <!-- Category Filter Tabs -->
            <div class="flex flex-wrap items-center gap-1.5 font-sans text-[10px] uppercase tracking-[0.2em]">
              <button
                v-for="cat in categories"
                :key="cat.id"
                type="button"
                @click="activeCategoryFilter = cat.id"
                class="px-3.5 py-2 border transition-colors"
                :class="Number(activeCategoryFilter) === Number(cat.id)
                  ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                  : 'bg-obsidian-950 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/40'"
              >
                {{ cat.name }}
              </button>
            </div>

            <div v-if="isLoadingMenu && menuItems.length === 0" class="py-10 flex items-center justify-center gap-2 text-xs font-mono text-ivory/55 border border-ivory/15 bg-obsidian-950">
              <Loader2 class="w-4 h-4 animate-spin text-brass-300" />
              <span>Loading menu items...</span>
            </div>

            <div v-else-if="filteredMenuDishes.length === 0" class="py-10 px-4 flex flex-col items-center justify-center text-center border border-ivory/15 bg-obsidian-950 space-y-2.5">
              <UtensilsCrossed class="w-7 h-7 text-ivory/30" />
              <p class="text-xs text-ivory/55">
                {{ menuItems.length === 0 ? 'Menu items could not be loaded yet.' : 'No dishes available in this category.' }}
              </p>
              <button
                type="button"
                @click="ensureMenuLoaded(true)"
                :disabled="isLoadingMenu"
                class="px-3.5 py-1.5 border border-ivory/25 bg-obsidian-900 font-sans text-[10px] uppercase tracking-[0.2em] text-ivory hover:border-ivory/65 disabled:opacity-50"
              >
                {{ isLoadingMenu ? 'Reloading...' : 'Reload Menu' }}
              </button>
            </div>

            <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-72 overflow-y-auto pr-1">
              <button
                v-for="dish in filteredMenuDishes"
                :key="dish.id"
                type="button"
                :disabled="isDishSoldOut(dish) || getDishAvailableToAdd(dish.id) <= 0"
                @click="selectDishForConfig(dish)"
                class="text-left p-3 border text-xs transition-all flex items-center justify-between gap-2.5"
                :class="isDishSoldOut(dish)
                  ? 'bg-obsidian-950/40 border-rose-500/20 text-ivory/45 opacity-60 cursor-not-allowed'
                  : getDishAvailableToAdd(dish.id) <= 0
                    ? 'bg-obsidian-950 border-emerald-400/35 text-ivory opacity-75 cursor-not-allowed'
                    : draftItem?.menu_item_id === dish.id
                      ? 'bg-ivory/10 border-brass-300 text-ivory cursor-pointer'
                      : getDishOrderQuantity(dish.id) > 0
                        ? 'bg-obsidian-950 border-emerald-400/45 text-ivory hover:border-ivory/50 cursor-pointer'
                        : 'bg-obsidian-950 border-ivory/15 text-ivory/75 hover:border-ivory/40 cursor-pointer'"
              >
                <div class="flex items-center gap-3 min-w-0">
                  <div class="w-12 h-12 bg-obsidian-900 border border-ivory/15 overflow-hidden flex-shrink-0 flex items-center justify-center">
                    <img
                      v-if="dish.image_url && brokenDishImages[dish.id] !== dish.image_url"
                      :src="dish.image_url"
                      :alt="dish.name"
                      loading="lazy"
                      decoding="async"
                      @error="markBrokenDish(dish)"
                      class="w-full h-full object-cover"
                    />
                    <UtensilsCrossed v-else class="w-4 h-4 text-ivory/25" />
                  </div>
                  <div class="min-w-0">
                    <div class="font-alegreya text-[15px] text-ivory truncate leading-snug">{{ dish.name }}</div>
                    <div class="flex items-center gap-2 mt-0.5 flex-wrap">
                      <span class="text-[11px] text-brass-300 font-mono">₱{{ Number(dish.price).toLocaleString() }}</span>
                      <span
                        v-if="!isDishSoldOut(dish) && dish.stock_remaining !== null && dish.stock_remaining !== undefined && Number(dish.stock_remaining) <= 5"
                        class="text-[10px] font-mono text-brass-300/85"
                      >
                        • {{ dish.stock_remaining }} left
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  v-if="isDishSoldOut(dish)"
                  class="px-2 py-0.5 bg-rose-500/10 border border-rose-500/35 text-rose-300 text-[9px] font-mono uppercase tracking-wider flex-shrink-0"
                >
                  Sold Out
                </span>
                <span
                  v-else-if="getDishOrderQuantity(dish.id) > 0"
                  class="px-2 py-0.5 bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 text-[10px] font-mono font-semibold flex-shrink-0"
                >
                  {{ getDishOrderQuantity(dish.id) }}x{{ getDishAvailableToAdd(dish.id) <= 0 ? ' max' : '' }}
                </span>
              </button>
            </div>

            <!-- Kiosk Item Configurator (Draft before Add Item) -->
            <div v-if="draftItem" class="p-4 bg-obsidian-950 border border-brass-400/45 space-y-3 text-xs">
              <div class="flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-brass-300">
                    Customize Item
                    <span v-if="getDishById(draftItem.menu_item_id)?.stock_remaining != null" class="text-ivory/50 font-mono normal-case tracking-normal">
                      • {{ getDishAvailableToAdd(draftItem.menu_item_id) }} available
                    </span>
                  </div>
                  <div class="font-alegreya text-base text-ivory truncate mt-0.5">{{ draftItem.name }}</div>
                </div>
                <div class="flex items-center gap-2.5 flex-shrink-0">
                  <div class="inline-flex items-center border border-ivory/20 bg-obsidian-900">
                    <button type="button" @click="adjustDraftQuantity(-1)" :disabled="draftItem.quantity <= 1" class="p-1.5 text-ivory/60 hover:text-ivory disabled:opacity-30">
                      <Minus class="w-3 h-3" />
                    </button>
                    <span class="px-2.5 font-mono text-[11px] text-ivory">{{ draftItem.quantity }}</span>
                    <button type="button" @click="adjustDraftQuantity(1)" :disabled="draftItem.quantity >= getDishAvailableToAdd(draftItem.menu_item_id)" class="p-1.5 text-ivory/60 hover:text-ivory disabled:opacity-30">
                      <Plus class="w-3 h-3" />
                    </button>
                  </div>
                  <span class="font-mono text-sm font-semibold text-brass-300">
                    ₱{{ (Number(draftItem.price) * Number(draftItem.quantity)).toLocaleString() }}
                  </span>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div v-if="isSteakCategory(draftItem.category_id)">
                  <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/55 mb-1">
                    Broiler Doneness
                  </label>
                  <LuxSelect
                    v-model="draftItem.cooking_preference"
                    :options="donenessOptions"
                    trigger-class="bg-obsidian-900 py-2 text-xs"
                  />
                </div>
                <div :class="isSteakCategory(draftItem.category_id) ? '' : 'sm:col-span-2'">
                  <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/55 mb-1">
                    Note (Optional)
                  </label>
                  <input
                    v-model="draftItem.special_instructions"
                    type="text"
                    placeholder="e.g. Carve tableside or chill prior"
                    class="w-full bg-obsidian-900 border border-ivory/20 px-2.5 py-2 text-base sm:text-xs text-ivory placeholder:text-ivory/35 focus:outline-none focus:border-ivory/70 transition-colors"
                  />
                </div>
              </div>

              <div class="pt-1 flex items-center justify-end gap-2">
                <button
                  type="button"
                  @click="draftItem = null"
                  class="px-3.5 py-2 border border-ivory/20 font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/65 hover:text-ivory hover:border-ivory/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  @click="confirmAddItem"
                  class="px-5 py-2 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 transition-all"
                >
                  Add Item — ₱{{ (Number(draftItem.price) * Number(draftItem.quantity)).toLocaleString() }}
                </button>
              </div>
            </div>
            <div v-else class="p-3.5 border border-dashed border-ivory/15 bg-obsidian-950/50 text-[11px] text-ivory/55 text-center">
              Select any dish above to customize quantity, doneness, or notes, then click <span class="text-ivory font-semibold">Add Item</span>.
            </div>
          </template>

          <!-- STEP 3: Payment & Proof Upload -->
          <template v-else-if="currentStep === 3">
            <div class="flex items-center justify-between gap-4">
              <button
                @click="restartCheckout"
                type="button"
                :disabled="isSubmitting || preparingHold"
                class="font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/60 hover:text-ivory inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
              >
                <ArrowLeft class="w-3.5 h-3.5" />
                <span>Back</span>
              </button>
            </div>

            <div class="pb-4 border-b border-ivory/10">
              <h2 class="font-bacasime text-xl sm:text-2xl tracking-[0.1em] uppercase text-ivory">GCash Payment</h2>
              <p class="text-sm text-ivory/70 mt-3">The ₱1,000 table charge is separate from your food preorder. A ₱1,600 preorder plus the table charge totals ₱2,600. Your booking must be confirmed before the hold expires. Contact the restaurant if you need help.</p>
              <p class="font-alegreya text-sm text-ivory/60 mt-1">Pay through GCash and attach your transfer screenshot for administrator review.</p>
            </div>

            <div>
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-2">
                Payment Method
              </label>
              <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
                <button
                  v-for="method in paymentMethods"
                  :key="method.id"
                  @click="selectPaymentMethod(method)"
                  type="button"
                  class="py-3 px-2 border font-sans text-[10px] font-semibold uppercase tracking-[0.2em] transition-all flex flex-col items-center justify-center gap-0.5"
                  :class="!method.available
                    ? 'bg-obsidian-950/40 border-ivory/10 text-ivory/35 cursor-not-allowed'
                    : paymentMethod === method.id
                      ? 'bg-ivory/90 border-ivory/90 text-obsidian-950'
                      : 'bg-obsidian-950 border-ivory/20 text-ivory/75 hover:border-ivory/55'"
                >
                  <span>{{ method.label }}</span>
                  <span v-if="!method.available" class="text-[9px] font-mono tracking-normal text-ivory/35 lowercase">unavailable</span>
                </button>
              </div>
              <p v-if="paymentMethodNotice" class="mt-2.5 p-2.5 bg-brass-400/10 border border-brass-400/35 text-brass-200 text-xs">
                {{ paymentMethodNotice }}
              </p>
            </div>

            <p v-if="heldBooking?.hold_expires_at" class="text-xs text-ivory/70">Your table and preorder quantities are held until {{ new Date(heldBooking.hold_expires_at).toLocaleString('en-PH', { timeZone: 'Asia/Manila' }) }} (Philippine time). If you already paid, submit proof even if the hold expires so staff can reconcile it.</p>
            <GcashInstructions />
            <label class="block text-xs">Actual amount transferred
              <input v-model="actualPaymentAmount" type="number" min="0.01" max="99999999.99" step="0.01" required class="block w-full mt-2 p-3 bg-obsidian-950 border border-ivory/20" />
            </label>
            <div data-field="proof_file" :data-error="Boolean(fieldErrors.proof_file)" class="scroll-mt-28">
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                Upload Payment Screenshot (Required)
              </label>
              <input
                type="file"
                accept="image/*,.avif,.webp,.jpg,.jpeg,.png,.pdf"
                @change="handleFileChange"
                class="w-full text-xs text-ivory/65 file:mr-3 file:py-2 file:px-4 file:border-0 file:font-sans file:text-[10px] file:uppercase file:tracking-[0.2em] file:font-semibold file:bg-ivory/90 file:text-obsidian-950 hover:file:bg-brass-300 border p-1.5 transition-colors"
                :class="fieldErrors.proof_file ? 'bg-rose-950/25 border-rose-500' : 'bg-obsidian-950 border-ivory/20'"
              />
              <p v-if="fieldErrors.proof_file" class="mt-1.5 text-[11px] text-rose-400">
                {{ fieldErrors.proof_file }}
              </p>
              <div v-else-if="proofFile" class="mt-2">
                <button
                  type="button"
                  @click="proofPreviewUrl && (showProofPreviewModal = true)"
                  class="text-[11px] font-mono text-emerald-300 text-left inline-flex items-center gap-1.5 transition-colors"
                  :class="proofPreviewUrl ? 'hover:text-emerald-200 underline decoration-emerald-400/50 underline-offset-2 cursor-pointer' : 'cursor-default'"
                >
                  <span>Attached: {{ proofFile.name }} ({{ Math.round(proofFile.size / 1024) }} KB)</span>
                </button>
              </div>
            </div>

            <div data-field="payment_reference_no" :data-error="Boolean(fieldErrors.payment_reference_no)" class="scroll-mt-28">
              <label class="block text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/55 mb-1.5">
                GCash Reference Number (Required)
              </label>
              <input
                v-model="paymentReferenceNo"
                type="text"
                @input="clearFieldError('payment_reference_no')"
                placeholder="Optional transaction reference"
                class="w-full bg-obsidian-950 border px-3 py-2.5 text-base sm:text-xs font-mono text-ivory focus:outline-none placeholder:text-ivory/35 transition-colors"
                :class="fieldErrors.payment_reference_no ? 'border-rose-500 focus:border-rose-400' : 'border-ivory/20 focus:border-ivory/70'"
              />
              <p v-if="fieldErrors.payment_reference_no" class="mt-1.5 text-[11px] text-rose-400">
                {{ fieldErrors.payment_reference_no }}
              </p>
            </div>

            <p v-if="fieldErrors.submit" role="alert" :data-error="true" class="scroll-mt-28 p-3 bg-rose-950/50 border border-rose-500/45 text-rose-200 text-xs">
              {{ fieldErrors.submit }}
            </p>
          </template>
        </div>

        <!-- Sticky Summary Sidebar -->
        <div class="lg:col-span-4 space-y-3 lg:sticky lg:top-28">
          <aside class="bg-obsidian-900 border border-ivory/15 overflow-hidden">
            <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>
            <div class="p-6 space-y-4">
              <div class="flex items-center gap-2 text-ivory border-b border-ivory/10 pb-3.5">
                <ShieldCheck class="w-4 h-4 text-brass-300" />
                <h2 class="font-bacasime text-sm tracking-[0.2em] uppercase">Booking Summary</h2>
              </div>

              <div class="space-y-3 text-xs">
                <div class="flex items-start justify-between gap-2">
                  <span class="text-ivory/55">Dining Zone</span>
                  <span class="font-alegreya text-sm text-ivory text-right">{{ selectedArea?.name || 'Not chosen yet' }}</span>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-ivory/55 inline-flex items-center gap-1.5"><Calendar class="w-3.5 h-3.5 text-ivory/45" /> Schedule</span>
                  <span class="font-mono text-ivory text-right">{{ selectedDate }} • {{ selectedSlotDisplay || 'Select slot' }}</span>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-ivory/55 inline-flex items-center gap-1.5"><Users class="w-3.5 h-3.5 text-ivory/45" /> Party Size</span>
                  <span class="font-mono text-ivory">{{ !guestCount ? 'Choose' : guestCount === 1 ? '1 Guest' : `${guestCount} Guests` }}</span>
                </div>

                <div class="pt-3 border-t border-ivory/10 space-y-2.5">
                  <div class="flex justify-between">
                    <span class="text-ivory/55">Table Charge</span>
                    <span class="font-mono text-ivory">{{ selectedArea ? `₱${Number(requiredDeposit).toLocaleString()}` : '₱1,000' }}</span>
                  </div>
                  <div
                    v-for="entry in selectedItems.slice(0, SUMMARY_PREVIEW_LIMIT)"
                    :key="entry.lineKey || entry.menu_item_id"
                    class="space-y-1 text-emerald-300"
                  >
                    <div class="flex justify-between gap-2 items-start">
                      <span class="min-w-0 truncate">
                        {{ entry.quantity }}x {{ entry.name }}<span v-if="entry.cooking_preference"> ({{ entry.cooking_preference }})</span>
                      </span>
                      <span class="font-mono flex-shrink-0">₱{{ (Number(entry.price) * Number(entry.quantity)).toLocaleString() }}</span>
                    </div>
                    <div v-if="entry.special_instructions" class="text-[10px] text-ivory/50 italic truncate pl-2">
                      Note: {{ entry.special_instructions }}
                    </div>
                    <div v-if="currentStep === 2" class="flex items-center justify-end gap-1.5 pt-0.5">
                      <div class="inline-flex items-center border border-ivory/20 bg-obsidian-950">
                        <button type="button" @click="adjustQuantity(entry, -1)" class="p-0.5 text-ivory/60 hover:text-ivory">
                          <Minus class="w-2.5 h-2.5" />
                        </button>
                        <span class="px-1.5 font-mono text-[10px] text-ivory">{{ entry.quantity }}</span>
                        <button type="button" @click="adjustQuantity(entry, 1)" :disabled="getDishAvailableToAdd(entry.menu_item_id) <= 0" class="p-0.5 text-ivory/60 hover:text-ivory disabled:opacity-30">
                          <Plus class="w-2.5 h-2.5" />
                        </button>
                      </div>
                      <button type="button" @click="adjustQuantity(entry, -99)" class="p-0.5 text-rose-300 hover:text-rose-200" title="Remove">
                        <Trash2 class="w-3 h-3" />
                      </button>
                    </div>
                  </div>
                  <button
                    v-if="selectedItems.length > SUMMARY_PREVIEW_LIMIT"
                    type="button"
                    @click="showAllSummaryItems = true"
                    class="w-full py-1.5 border border-ivory/20 text-ivory/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/55 hover:text-ivory transition-colors"
                  >
                    View All ({{ selectedItems.length }} Lines • {{ totalOrderItemsCount }} Items)
                  </button>
                </div>

                <div class="pt-3.5 border-t border-ivory/15 flex items-center justify-between">
                  <span class="text-[10px] font-sans font-semibold uppercase tracking-[0.22em] text-ivory/65">Total Due</span>
                  <span class="font-mono text-lg font-semibold text-brass-300">₱{{ totalInitialPayment.toLocaleString() }}</span>
                </div>
              </div>
            </div>
          </aside>

          <!-- Primary Step CTA below the receipt -->
          <button
            v-if="currentStep === 1"
            type="button"
            @click="goToStep2"
            :disabled="isCheckingSlots"
            class="w-full px-6 py-3.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all disabled:opacity-40"
          >
            Continue →
          </button>

          <button
            v-else-if="currentStep === 2"
            type="button"
            @click="goToStep3" :disabled="preparingHold"
            class="w-full px-6 py-3.5 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] transition-all active:scale-[0.98]"
            :class="selectedItems.length > 0
              ? 'bg-ivory/90 text-obsidian-950 border border-ivory/90 hover:bg-brass-300 hover:border-brass-300'
              : 'bg-obsidian-900 border border-ivory/35 text-ivory hover:border-ivory/80'"
          >
            {{ selectedItems.length > 0
              ? `Continue (${totalOrderItemsCount} ${totalOrderItemsCount === 1 ? 'Item' : 'Items'}) →`
              : 'Skip Food & Continue →' }}
          </button>

          <button
            v-else-if="currentStep === 3"
            type="button"
            @click="handleConfirmPayment"
            :disabled="isSubmitting || isPreparingProof"
            class="w-full px-6 py-3.5 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <Loader2 v-if="isSubmitting || isPreparingProof" class="w-4 h-4 animate-spin" />
            <span>
              {{ isPreparingProof
                ? 'Preparing Photo...'
                : isSubmitting
                  ? 'Submitting...'
                  : 'Submit Reservation →' }}
            </span>
          </button>
        </div>
      </div>
    </section>

    <!-- All Pre-Ordered Items Modal -->
    <div
      v-if="showAllSummaryItems && selectedItems.length > 0"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85"
      @click="showAllSummaryItems = false"
    >
      <div class="w-full max-w-md bg-obsidian-900 border border-ivory/15 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col" @click.stop>
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent"></div>
        <div class="px-5 py-4 border-b border-ivory/10 flex items-center justify-between">
          <div>
            <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-ivory/50">Booking Pre-Order</div>
            <h3 class="font-bacasime text-lg tracking-[0.12em] uppercase text-ivory mt-0.5">All Pre-Ordered Items ({{ totalOrderItemsCount }})</h3>
          </div>
          <button type="button" @click="showAllSummaryItems = false" class="p-1 text-ivory/55 hover:text-ivory transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>
        <div class="p-5 overflow-y-auto space-y-2.5 text-xs">
          <div
            v-for="entry in selectedItems"
            :key="`all-${entry.lineKey || entry.menu_item_id}`"
            class="p-3.5 bg-obsidian-950 border border-ivory/15 space-y-1.5"
          >
            <div class="flex justify-between gap-2 text-ivory">
              <span><strong class="text-brass-300 font-mono">{{ entry.quantity }}x</strong> {{ entry.name }}</span>
              <span class="font-mono text-brass-300 flex-shrink-0">₱{{ (Number(entry.price) * Number(entry.quantity)).toLocaleString() }}</span>
            </div>
            <div v-if="entry.cooking_preference || entry.special_instructions" class="text-[11px] text-emerald-300 font-mono">
              {{ [entry.cooking_preference, entry.special_instructions].filter(Boolean).join(' • ') }}
            </div>
            <div v-if="currentStep === 2" class="flex items-center justify-end gap-2 pt-0.5">
              <div class="inline-flex items-center border border-ivory/20 bg-obsidian-900">
                <button type="button" @click="adjustQuantity(entry, -1)" class="p-1 text-ivory/60 hover:text-ivory">
                  <Minus class="w-3 h-3" />
                </button>
                <span class="px-2 font-mono text-[11px] text-ivory">{{ entry.quantity }}</span>
                <button type="button" @click="adjustQuantity(entry, 1)" :disabled="getDishAvailableToAdd(entry.menu_item_id) <= 0" class="p-1 text-ivory/60 hover:text-ivory disabled:opacity-30">
                  <Plus class="w-3 h-3" />
                </button>
              </div>
              <button type="button" @click="adjustQuantity(entry, -99)" class="p-1 text-rose-300 hover:text-rose-200" title="Remove">
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        <div class="px-5 py-3.5 border-t border-ivory/10 bg-obsidian-950 flex items-center justify-between text-xs font-mono">
          <span class="font-sans text-[10px] uppercase tracking-[0.2em] text-ivory/55">Food Preorder</span>
          <span class="font-semibold text-brass-300">₱{{ mealDepositAmount.toLocaleString() }}</span>
        </div>
      </div>
    </div>

    <!-- Uploaded Payment Proof Preview Modal -->
    <div
      v-if="showProofPreviewModal && proofPreviewUrl"
      class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/90"
      @click="showProofPreviewModal = false"
    >
      <div class="relative w-fit max-w-[92vw] max-h-[90vh] bg-obsidian-900 border border-ivory/20 p-2.5 flex flex-col items-end" @click.stop>
        <button
          type="button"
          @click="showProofPreviewModal = false"
          class="mb-2 p-1 text-ivory/60 hover:text-ivory transition-colors"
          aria-label="Close preview"
        >
          <X class="w-4 h-4" />
        </button>
        <iframe
          v-if="proofPreviewIsPdf"
          :src="proofPreviewUrl"
          class="w-[82vw] max-w-2xl h-[78vh] border-0 bg-obsidian-950"
          title="Uploaded payment proof PDF"
        ></iframe>
        <img
          v-else
          :src="proofPreviewUrl"
          alt="Selected payment proof preview"
          class="block max-h-[82vh] w-auto max-w-full object-contain"
        />
      </div>
    </div>
  </div>
</template>
