<script setup>
import DishPhoto from '../components/ui/DishPhoto.vue'
import SkeletonBlock from '../components/ui/SkeletonBlock.vue'
import FormFieldMessage from '../components/ui/FormFieldMessage.vue'
import { ref, computed, watch, onMounted, onBeforeUnmount, nextTick, inject } from 'vue'
import { useRouter } from 'vue-router'
import { Calendar, Users, UtensilsCrossed, ShieldCheck, CheckCircle2, ArrowLeft, Plus, Minus, Trash2, X, Loader2, CreditCard, AlertTriangle, AlertCircle, Receipt } from 'lucide-vue-next'
import api from '../composables/useApi'
import { reservationPricing } from '../utils/reservationPricing'
import { bookingDateError, useBookingDates } from '../composables/useBookingDates'
import { useAuth } from '../composables/useAuth'
import { usePublicData } from '../composables/usePublicData'
import { scrollToFirstError } from '../utils/formScroll'
import { useFormValidation } from '../composables/useFormValidation'
import LuxSelect from '../components/ui/LuxSelect.vue'

const donenessOptions = ['Rare', 'Medium-Rare', 'Medium', 'Medium-Well', 'Well-Done'].map(t => ({ value: t, label: t }))

const emit = defineEmits(['open-auth', 'view-bookings', 'view-receipt', 'confirmed'])

const router = useRouter()
const { isAuthenticated, isStaffOrAdmin, role, logout, isSigningOut } = useAuth()
const { categories, diningAreas, menuItems, menuLoaded, areasLoaded, loadBootstrap } = usePublicData()
const loadingReceipt = inject('loadingReceipt', ref(null))

// 4-step onboarding: 1 = Table & Schedule, 2 = Food (Optional), 3 = Payment, 4 = Confirmation
const currentStep = ref(1)
const stepDirection = ref('forward')
const formContainerRef = ref(null)
const availabilitySlots = ref([])
const isLoadingInit = ref(!areasLoaded.value && diningAreas.value.length === 0)
const isCheckingSlots = ref(false)
const slotError = ref('')
const isSubmitting = ref(false)
const submittingOutcome = ref('')
const errorMessage = ref('')
const { fieldErrors, clearFieldError, onFieldBlur, onFieldInput, validateAll, resetValidation } = useFormValidation()
const createdBooking = ref(null)
const checkingCheckout = ref(false)
const waitingForAuthToSubmit = ref(false)

// Step 1 state: local calendar date (avoids UTC midnight date shift in UTC+8)
const { tomorrowStr, maxDateStr, refreshBookingDates } = useBookingDates()
const selectedAreaId = ref(null)
const selectedDate = ref(tomorrowStr.value)
const selectedSlot = ref('')
const dateIssue = computed(() => bookingDateError(selectedDate.value, tomorrowStr.value, maxDateStr.value))
const diningDateMessage = computed(() => dateIssue.value || fieldErrors.value.reservation_date)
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

watch(currentStep, async (step, prevStep) => {
  stepDirection.value = step >= (prevStep ?? 1) ? 'forward' : 'back'
  if (step === 1) {
    await nextTick()
    resizeSpecialRequests()
  }
})

// Step 2 state: kiosk-style item configurator -> optional pre-order receipt
const selectedItems = ref([])
const draftItem = ref(null)
const foodReviewNotice = ref(null)
const showAllSummaryItems = ref(false)
const SUMMARY_PREVIEW_LIMIT = 4
const activeCategoryFilter = ref(null)
const isLoadingMenu = ref(false)
const loadingDishList = computed(() => isLoadingMenu.value && !menuItems.value.length)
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
  if (!dish || dish.is_available === false) return 0
  if (dish.stock_remaining === null || dish.stock_remaining === undefined) return 10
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

// Step 3 state: simulated demo card checkout
const attendeeName = ref('')
const demoCardDigits = ref('')
const demoCvv = ref('')
const showDemoConfirmModal = ref(false)
const ATTENDEE_NAME_REGEX = /^[\p{L}\s.'-]+$/u

const isValidAttendeeName = (value) => {
  const trimmed = String(value || '').trim()
  if (!trimmed || !ATTENDEE_NAME_REGEX.test(trimmed)) return false
  return (trimmed.match(/\p{L}/gu) || []).length >= 2
}

const step1Validators = {
  dining_area_id: () => (!selectedAreaId.value ? 'Select a dining zone to see available tables.' : ''),
  reservation_date: () => (!selectedDate.value || selectedDate.value < restaurantMinimum() || selectedDate.value > maxDateStr.value
    ? 'Choose a date from tomorrow through 90 days ahead (Philippine time).'
    : ''),
  guest_count: () => (!guestCount.value || !isGuestCountSupported(Number(guestCount.value), selectedArea.value || {})
    ? 'Choose a party size supported by your selected dining zone.'
    : ''),
  time_slot: () => (selectedAreaId.value && !selectedSlot.value ? 'Choose an available seating time slot.' : ''),
}

const step3Validators = {
  attendee_name: () => {
    if (!attendeeName.value.trim()) return 'Enter the name of the guest attending the table.'
    if (!isValidAttendeeName(attendeeName.value)) return 'Use letters only (at least 2 letters, no numbers).'
    return ''
  },
  demo_card_number: () => {
    if (demoCardDigits.value.length === 0) return 'Enter any 9 random digits for the demonstration card.'
    if (demoCardDigits.value.length !== 9) return `Enter all 9 digits (${demoCardDigits.value.length}/9 entered).`
    return ''
  },
  demo_cvv: () => {
    if (demoCvv.value.length === 0) return 'Enter any 4 random digits for the demonstration CVV.'
    if (demoCvv.value.length !== 4) return `Enter all 4 digits (${demoCvv.value.length}/4 entered).`
    return ''
  },
}

const handleAttendeeNameInput = (event) => {
  const cleaned = String(event.target.value || '').replace(/[^\p{L}\s.'-]/gu, '').slice(0, 120)
  attendeeName.value = cleaned
  event.target.value = cleaned
  onFieldInput('attendee_name', step3Validators.attendee_name)
  clearFieldError('submit')
}

const formattedDemoCard = computed(() => {
  const digits = demoCardDigits.value
  return digits.replace(/(\d{3})(?=\d)/g, '$1 - ')
})

const handleDemoCardInput = (event) => {
  const rawDigits = String(event.target.value || '').replace(/\D/g, '').slice(0, 9)
  demoCardDigits.value = rawDigits
  event.target.value = rawDigits.replace(/(\d{3})(?=\d)/g, '$1 - ')
  onFieldInput('demo_card_number', step3Validators.demo_card_number)
  clearFieldError('submit')
}

const handleDemoCvvInput = (event) => {
  const rawDigits = String(event.target.value || '').replace(/\D/g, '').slice(0, 4)
  demoCvv.value = rawDigits
  event.target.value = rawDigits
  onFieldInput('demo_cvv', step3Validators.demo_cvv)
  clearFieldError('submit')
}

const isCheckoutFormReady = computed(() => {
  return isValidAttendeeName(attendeeName.value) && demoCardDigits.value.length === 9 && demoCvv.value.length === 4
})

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
  {
    isLoadingInit.value = !areasLoaded.value && !diningAreas.value.length
    errorMessage.value = ''
    try {
      await loadBootstrap(!menuLoaded.value || !areasLoaded.value || menuItems.value.length === 0)
    } catch {
      errorMessage.value = 'Unable to load dining zones right now.'
    } finally {
      isLoadingInit.value = false
    }
  }
}

let slotRequestVersion = 0
const checkSlots = async () => {
  const requestVersion = ++slotRequestVersion
  if (!selectedAreaId.value || !selectedDate.value || selectedDate.value < restaurantMinimum() || selectedDate.value > maxDateStr.value || !guestCount.value) {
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
    if (requestVersion !== slotRequestVersion || currentStep.value !== 1) return
    availabilitySlots.value = response.data.data.slots || []
    if (!availabilitySlots.value.some(s => s.time_slot === selectedSlot.value && s.is_available)) {
      selectedSlot.value = ''
    }
  } catch (err) {
    if (requestVersion !== slotRequestVersion || currentStep.value !== 1) return
    availabilitySlots.value = []
    selectedSlot.value = ''
    slotError.value = err?.response?.data?.message || 'Unable to check table availability right now.'
  } finally {
    if (requestVersion === slotRequestVersion) isCheckingSlots.value = false
  }
}

const refreshPublicAvailability = async () => {
  if (currentStep.value !== 1) return
  try { await loadBootstrap(true); if (currentStep.value === 1) await checkSlots() } catch { slotError.value = 'Unable to refresh availability. Try again before booking.' }
}

onMounted(() => {
  window.addEventListener('focus', refreshPublicAvailability)
  loadInitialData()
  if (!isAuthenticated.value) {
    emit('open-auth')
  }
})

onBeforeUnmount(() => {
  window.removeEventListener('focus', refreshPublicAvailability)
})

watch(categories, (cats) => {
  if (!cats || cats.length === 0) return
  if (!cats.some(c => Number(c.id) === Number(activeCategoryFilter.value))) {
    activeCategoryFilter.value = cats[0].id
  }
}, { immediate: true })

watch([selectedAreaId, selectedDate, guestCount, tomorrowStr, maxDateStr], () => {
  clearFieldError('time_slot')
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

const getAreaPreviewImage = (area) => {
  const name = String(area?.name || '').toLowerCase()
  if (name.includes('wine') || name.includes('cellar')) return '/wine-cellar.jpg'
  if (name.includes('skyline') || name.includes('mezzanine') || name.includes('terrace')) return '/skyline.jpg'
  if (name.includes('chef')) return '/chef-experience.jpg'
  if (name.includes('dining') || name.includes('hall') || name.includes('main')) return '/dining-hall.jpg'
  return '/dining-hall.jpg'
}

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
  return selectedArea.value?.required_table_deposit ?? 1500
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

const mealDepositAmount = computed(() => reservationPricing(mealTotalAmount.value, requiredDeposit.value).additionalPreorder)

const totalInitialPayment = computed(() => {
  return Number(requiredDeposit.value) + Number(mealDepositAmount.value)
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

const restaurantMinimum = () => {
  refreshBookingDates()
  return tomorrowStr.value
}

const goToStep2 = async () => {
  if (!validateAll(step1Validators)) {
    await scrollFormError()
    return
  }

  if (menuItems.value.length === 0) {
    ensureMenuLoaded(true)
  }
  draftItem.value = null
  slotRequestVersion++
  isCheckingSlots.value = false
  currentStep.value = 2
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const syncPreorderCartWithCatalog = () => {
  const seenPriceIds = new Set()
  const seenIssueIds = new Set()
  const priceChanges = []
  const availabilityIssues = []
  let firstAffectedCategoryId = null

  for (const item of selectedItems.value) {
    const latest = getDishById(item.menu_item_id)

    if (!latest || latest.is_available === false) {
      if (!seenIssueIds.has(item.menu_item_id)) {
        seenIssueIds.add(item.menu_item_id)
        availabilityIssues.push(`${item.name} is no longer available — remove it from your order to continue.`)
      }
      continue
    }

    if (latest.name && item.name !== latest.name) {
      item.name = latest.name
    }

    const oldPrice = Number(item.price)
    const newPrice = Number(latest.price)
    if (oldPrice !== newPrice) {
      item.price = newPrice
      if (firstAffectedCategoryId === null) firstAffectedCategoryId = latest.category_id
      if (!seenPriceIds.has(item.menu_item_id)) {
        seenPriceIds.add(item.menu_item_id)
        priceChanges.push(`${latest.name}: ₱${oldPrice.toLocaleString()} → ₱${newPrice.toLocaleString()}`)
      }
    }

    const stockLimited = latest.stock_remaining !== null && latest.stock_remaining !== undefined
    if (stockLimited && !seenIssueIds.has(item.menu_item_id)) {
      const remaining = Math.max(0, Number(latest.stock_remaining))
      const orderedQty = getDishOrderQuantity(item.menu_item_id)
      if (remaining <= 0) {
        seenIssueIds.add(item.menu_item_id)
        if (firstAffectedCategoryId === null) firstAffectedCategoryId = latest.category_id
        availabilityIssues.push(`${latest.name} is now sold out — remove it from your order to continue.`)
      } else if (orderedQty > remaining) {
        seenIssueIds.add(item.menu_item_id)
        if (firstAffectedCategoryId === null) firstAffectedCategoryId = latest.category_id
        availabilityIssues.push(`${latest.name} only has ${remaining} left (you selected ${orderedQty}) — reduce the quantity to continue.`)
      }
    }
  }

  return {
    priceChanges,
    availabilityIssues,
    firstAffectedCategoryId,
    hasIssues: availabilityIssues.length > 0,
    hasPriceChanges: priceChanges.length > 0,
  }
}

const buildFoodReviewNotice = (syncResult, fallbackMessage = '') => {
  if (syncResult.hasIssues) {
    return {
      tone: 'error',
      title: 'Your food pre-order needs an update',
      items: [
        ...syncResult.availabilityIssues,
        ...syncResult.priceChanges.map(change => `Price updated — ${change}`),
      ],
      hint: 'Adjust or remove the affected item(s) in your Booking Summary, then click Continue to proceed to payment.',
    }
  }
  if (syncResult.hasPriceChanges) {
    return {
      tone: 'warning',
      title: 'Menu prices changed while you were booking',
      items: syncResult.priceChanges,
      hint: 'Your Booking Summary now shows the latest prices. Review your food order, then click Continue when ready to pay.',
    }
  }
  if (fallbackMessage) {
    return {
      tone: 'error',
      title: 'Please review your food pre-order',
      items: [fallbackMessage],
      hint: 'Check your selected dishes and updated total, then click Continue when ready.',
    }
  }
  return null
}

const goToStep3 = async () => {
  if (checkingCheckout.value) return
  if (selectedDate.value < restaurantMinimum() || selectedDate.value > maxDateStr.value) {
    currentStep.value = 1
    fieldErrors.value.reservation_date = 'Choose a date from tomorrow through 90 days ahead (Philippine time).'
    selectedSlot.value = ''
    return
  }
  if (!isAuthenticated.value) { emit('open-auth'); return }
  fieldErrors.value = {}; foodReviewNotice.value = null; draftItem.value = null; checkingCheckout.value = true
  try {
    const [availability] = await Promise.all([
      api.get('/reservations/availability', { params: {
        date: selectedDate.value, dining_area_id: selectedAreaId.value, guest_count: guestCount.value,
      } }),
      loadBootstrap(true),
    ])
    if (!availability.data.data.slots.some(slot => slot.time_slot === selectedSlot.value && slot.is_available)) {
      currentStep.value = 1
      selectedSlot.value = ''
      availabilitySlots.value = availability.data.data.slots
      fieldErrors.value.time_slot = 'Choose an available seating time to continue.'
      return
    }
    const syncResult = syncPreorderCartWithCatalog()
    if (syncResult.hasIssues || syncResult.hasPriceChanges) {
      if (syncResult.firstAffectedCategoryId !== null) {
        activeCategoryFilter.value = syncResult.firstAffectedCategoryId
      }
      foodReviewNotice.value = buildFoodReviewNotice(syncResult)
      await scrollFormError()
      return
    }
    currentStep.value = 3
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) {
    const message = err?.response?.data?.message || err.message || 'Unable to check availability.'
    if (err?.response?.data?.errors?.time_slot || /table.*available|seating time|time slot/i.test(message)) {
      currentStep.value = 1
      selectedSlot.value = ''
      fieldErrors.value.time_slot = message
      await checkSlots()
    } else {
      fieldErrors.value.stock = message
    }
    await scrollFormError()
  }
  finally { checkingCheckout.value = false }
}

const editCheckout = () => {
  showDemoConfirmModal.value = false
  fieldErrors.value = {}
  foodReviewNotice.value = null
  currentStep.value = 2
}

const handleOpenDemoConfirmation = async () => {
  if (isSubmitting.value) return
  clearFieldError('submit')

  if (!isAuthenticated.value) {
    waitingForAuthToSubmit.value = true
    emit('open-auth')
    return
  }

  if (!validateAll(step3Validators)) {
    await scrollFormError()
    return
  }

  showDemoConfirmModal.value = true
}

const submitDemoPayment = async (outcome) => {
  if (isSubmitting.value) return
  fieldErrors.value = {}

  if (!isAuthenticated.value) {
    showDemoConfirmModal.value = false
    waitingForAuthToSubmit.value = true
    emit('open-auth')
    return
  }

  isSubmitting.value = true
  submittingOutcome.value = outcome
  try {
    const response = await api.post('/reservations', {
      attendee_name: attendeeName.value.trim(),
      dining_area_id: selectedAreaId.value,
      reservation_date: selectedDate.value,
      time_slot: selectedSlot.value,
      guest_count: guestCount.value,
      special_requests: specialRequests.value || null,
      expected_total: totalInitialPayment.value,
      preordered_items: selectedItems.value.map(item => ({
        menu_item_id: item.menu_item_id,
        quantity: item.quantity,
        cooking_preference: item.cooking_preference || null,
        special_instructions: item.special_instructions || null,
      })),
      demo_card_number: demoCardDigits.value,
      demo_cvv: demoCvv.value,
      demo_outcome: outcome,
    })

    showDemoConfirmModal.value = false
    createdBooking.value = response.data.data
    demoCardDigits.value = ''
    demoCvv.value = ''
    emit('confirmed', createdBooking.value)
    loadBootstrap(true).catch(() => {})
    currentStep.value = 4
    window.scrollTo({ top: 0, behavior: 'smooth' })
  } catch (err) {
    showDemoConfirmModal.value = false
    if (err?.response?.status === 401) {
      await logout()
      return
    }
    const serverCode = err?.response?.data?.code || ''
    const serverMessage = err?.response?.data?.message || ''
    const errors = err?.response?.data?.errors

    // If the last matching table was taken (or the chosen seating closed/passed) during checkout,
    // return the guest to Step 1 with refreshed slots instead of trapping them on Step 3.
    if (
      serverCode === 'RSH01' ||
      (serverCode === 'RSH05' && /seating|closed|time slot|passed/i.test(serverMessage))
    ) {
      selectedSlot.value = ''
      currentStep.value = 1
      fieldErrors.value.time_slot = serverMessage || 'That time slot is no longer available. Please choose another seating time.'
      await Promise.all([
        checkSlots(),
        loadBootstrap(true).catch(() => {}),
      ])
      await scrollFormError()
      return
    }

    // If menu pricing, stock, or dish availability changed while on Step 3, refresh the live catalog,
    // update cart prices, and redirect to Step 2 with a reminder naming the exact affected dish(es).
    if (['RSH02', 'RSH03', 'RSH07'].includes(serverCode)) {
      let syncResult = { priceChanges: [], availabilityIssues: [], firstAffectedCategoryId: null, hasIssues: false, hasPriceChanges: false }
      try {
        await loadBootstrap(true)
        syncResult = syncPreorderCartWithCatalog()
      } catch {
        // Keep server error visible even if background refresh fails
      }
      if (syncResult.firstAffectedCategoryId !== null) {
        activeCategoryFilter.value = syncResult.firstAffectedCategoryId
      }
      foodReviewNotice.value = buildFoodReviewNotice(
        syncResult,
        serverMessage || 'Your food pre-order changed while checking out. Please review your dishes before paying.'
      )
      draftItem.value = null
      currentStep.value = 2
      window.scrollTo({ top: 0, behavior: 'smooth' })
      await scrollFormError()
      return
    }

    if (errors) {
      for (const [key, messages] of Object.entries(errors)) {
        if (messages?.[0]) fieldErrors.value[key] = messages[0]
      }
      if (fieldErrors.value.dining_area_id || fieldErrors.value.reservation_date || fieldErrors.value.time_slot) {
        currentStep.value = 1
      } else if (!fieldErrors.value.attendee_name && !fieldErrors.value.demo_card_number && !fieldErrors.value.demo_cvv) {
        const firstKey = Object.keys(errors)[0]
        fieldErrors.value.submit = errors[firstKey]?.[0] || 'Validation failed.'
      }
    } else {
      fieldErrors.value.submit = serverMessage || 'Unable to process reservation payment.'
    }
    await scrollFormError()
  } finally {
    isSubmitting.value = false
    submittingOutcome.value = ''
  }
}

const resetBooking = () => {
  currentStep.value = 1
  selectedAreaId.value = null
  guestCount.value = null
  selectedSlot.value = ''
  selectedItems.value = []
  draftItem.value = null
  foodReviewNotice.value = null
  showAllSummaryItems.value = false
  activeCategoryFilter.value = categories.value[0]?.id ?? null
  specialRequests.value = ''
  createdBooking.value = null
  attendeeName.value = ''
  demoCardDigits.value = ''
  demoCvv.value = ''
  showDemoConfirmModal.value = false
  errorMessage.value = ''
  resetValidation()
  availabilitySlots.value = []
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory pb-24">
    <section class="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-16 pt-8 sm:pt-10">
      <!-- Editorial Header & Step Strip -->
      <div class="mb-8 flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-white/15">
        <div>
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-white/70">Table Reservation</p>
          <h1 class="font-bacasime text-3xl sm:text-4xl tracking-[0.06em] text-white leading-none mt-2">
            Reserve Your Table
          </h1>
        </div>
        <div v-if="isAuthenticated && !isStaffOrAdmin" class="flex flex-wrap items-center gap-2.5 sm:gap-3.5 text-[11px] font-sans uppercase tracking-[0.18em]">
          <span class="transition-colors duration-200" :class="currentStep >= 1 ? 'text-white font-semibold' : 'text-white/40'">1. Table</span>
          <span class="text-white/30">/</span>
          <span class="transition-colors duration-200" :class="currentStep >= 2 ? 'text-white font-semibold' : 'text-white/40'">2. Food (Optional)</span>
          <span class="text-white/30">/</span>
          <span class="transition-colors duration-200" :class="currentStep >= 3 ? 'text-white font-semibold' : 'text-white/40'">3. Payment</span>
          <span class="text-white/30">/</span>
          <span class="transition-colors duration-200" :class="currentStep === 4 ? 'text-brass-200 font-semibold' : 'text-white/40'">4. Confirmation</span>
        </div>
      </div>

      <Transition name="alert-slide">
        <div v-if="errorMessage" role="alert" class="mb-6 p-4 rounded-sm bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs sm:text-sm">
          {{ errorMessage }}
        </div>
      </Transition>

      <!-- Sign-in Required Gate before Onboarding -->
      <div v-if="isStaffOrAdmin" role="dialog" aria-modal="true" aria-labelledby="customer-account-title" class="max-w-lg mx-auto my-10 rounded-sm border border-white/20 bg-white/[0.04] p-7 sm:p-9 space-y-5">
        <h2 id="customer-account-title" class="font-bacasime text-2xl text-white">A customer account is required</h2>
        <p class="font-alegreya text-base text-white/80 leading-relaxed">
          You're currently signed in with {{ role === 'admin' ? 'an admin' : 'a staff' }} account. Sign in with a customer account to reserve a table.
        </p>
        <div class="flex gap-3 pt-1">
          <button type="button" @click="router.push('/')" class="flex-1 min-h-11 rounded-sm border border-white/25 bg-white/[0.04] text-white px-4 py-3 text-xs uppercase tracking-[0.18em] font-sans hover:border-white/60 transition-colors">
            Back
          </button>
          <button type="button" :disabled="isSigningOut" @click="logout()" class="flex-1 min-h-11 rounded-sm bg-white text-obsidian-950 px-4 py-3 text-xs uppercase tracking-[0.18em] font-sans font-semibold hover:bg-brass-200 inline-flex items-center justify-center gap-2 disabled:opacity-50 transition-colors" :aria-busy="isSigningOut">
            <Loader2 v-if="isSigningOut" class="w-4 h-4 animate-spin" />
            <span>{{ isSigningOut ? 'Signing out...' : 'Sign Out' }}</span>
          </button>
        </div>
      </div>

      <div v-else-if="!isAuthenticated" class="max-w-lg mx-auto my-8 rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>
        <div class="p-8 sm:p-10 text-center space-y-5">
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-white/65">Table Reservations</p>
          <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.06em] text-white">Sign In or Create an Account</h2>
          <p class="font-alegreya text-[15px] text-white/75 leading-relaxed">
            Sign in to your account or create one to reserve your table and enjoy a memorable dining experience with us.
          </p>
          <div class="pt-2 flex flex-wrap justify-center gap-3">
            <button
              @click="emit('open-auth')"
              class="lux-btn px-6 py-3 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold tracking-[0.22em] uppercase hover:bg-brass-200"
            >
              Sign In / Register
            </button>
            <button
              @click="router.push('/menu')"
              class="lux-btn px-5 py-3 rounded-sm border border-white/25 bg-white/[0.04] text-white font-sans text-[10px] uppercase tracking-[0.2em] hover:border-white/65"
            >
              Browse Menu
            </button>
          </div>
        </div>
      </div>

      <!-- Step 4: Confirmation -->
      <div v-else-if="currentStep === 4" class="max-w-xl mx-auto my-6 rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>
        <div class="p-8 sm:p-10 text-center space-y-5">
          <div class="confirm-badge-enter w-14 h-14 mx-auto rounded-none bg-emerald-500/15 border border-emerald-400/50 flex items-center justify-center text-emerald-300">
            <CheckCircle2 class="w-7 h-7" />
          </div>
          <div class="confirm-title-enter">
            <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-emerald-300">Payment Approved</p>
            <h2 class="font-bacasime text-2xl sm:text-3xl tracking-[0.08em] uppercase text-white mt-1.5">Reservation Confirmed</h2>
            <p v-if="createdBooking" class="font-mono text-sm text-white/85 mt-2">
              Booking Code: <span class="text-white font-semibold">{{ createdBooking.reservation_code }}</span>
            </p>
          </div>
          <div v-if="createdBooking" class="confirm-card-enter rounded-sm bg-white/[0.04] border border-white/15 p-4 text-left text-xs sm:text-[13px] space-y-2.5">
            <div class="flex justify-between gap-3">
              <span class="text-white/65">Attending Guest</span>
              <span class="text-white font-medium text-right">{{ createdBooking.attendee_name || createdBooking.customer?.name }}</span>
            </div>
            <div class="flex justify-between gap-3">
              <span class="text-white/65">Assigned Table</span>
              <span class="font-mono text-emerald-300 text-right">{{ createdBooking.assigned_table }} • {{ createdBooking.dining_area }}</span>
            </div>
            <div v-if="createdBooking.payments?.[0]?.receipt_number" class="flex justify-between gap-3">
              <span class="text-white/65">Receipt No.</span>
              <span class="font-mono text-white text-right">{{ createdBooking.payments[0].receipt_number }}</span>
            </div>
            <div v-if="createdBooking.payments?.[0]?.payment_reference_no" class="flex justify-between gap-3">
              <span class="text-white/65">Payment Ref.</span>
              <span class="font-mono text-white/90 text-right">{{ createdBooking.payments[0].payment_reference_no }}</span>
            </div>
          </div>
          <p class="confirm-card-enter font-alegreya text-[15px] text-white/75 leading-relaxed">
            Your simulated card payment was accepted and your table is instantly reserved. Present your booking code or digital receipt upon arrival.
          </p>
          <div class="confirm-card-enter pt-3 flex flex-wrap justify-center gap-3">
            <button
              v-if="createdBooking"
              type="button"
              :disabled="loadingReceipt === createdBooking.reservation_code"
              :aria-busy="loadingReceipt === createdBooking.reservation_code"
              @click="emit('view-receipt', createdBooking)"
              class="lux-btn min-w-[180px] justify-center px-5 py-2.5 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-200 inline-flex items-center gap-2 disabled:opacity-55"
            >
              <Loader2 v-if="loadingReceipt === createdBooking.reservation_code" class="w-3.5 h-3.5 animate-spin" />
              <Receipt v-else class="w-3.5 h-3.5" />
              <span>{{ loadingReceipt === createdBooking.reservation_code ? 'Loading receipt...' : 'View Digital Receipt' }}</span>
            </button>
            <button
              type="button"
              @click="emit('view-bookings')"
              class="lux-btn px-5 py-2.5 rounded-sm border border-white/30 bg-white/[0.04] text-white font-sans text-[10px] font-semibold uppercase tracking-[0.2em] hover:border-white/75"
            >
              View My Bookings
            </button>
            <button
              type="button"
              @click="resetBooking"
              class="lux-btn px-5 py-2.5 rounded-sm border border-white/20 text-white/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-white/55 hover:text-white"
            >
              Book Another Table
            </button>
          </div>
        </div>
      </div>

      <!-- Steps 1, 2, 3 -->
      <div v-else class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start" :aria-busy="isLoadingInit">
        <div ref="formContainerRef" class="lg:col-span-8 p-6 sm:p-8 rounded-sm bg-white/[0.03] border border-white/15 shadow-2xl overflow-hidden">
          <Transition :name="stepDirection === 'forward' ? 'step-forward' : 'step-back'" mode="out-in">
          <!-- STEP 1: Table, Dining Date, Guest Count & Time Slot -->
          <div v-if="currentStep === 1" key="step-1" class="space-y-7">
            <div class="pb-4 border-b border-white/15">
              <h2 class="font-bacasime text-2xl sm:text-[1.65rem] tracking-[0.06em] text-white leading-tight">
                Choose Your Table &amp; Schedule
              </h2>
              <p class="font-alegreya text-[15px] text-white/75 mt-1.5">
                Choose a dining zone, a date from tomorrow onward, and your party size. Dates follow Philippine time.
              </p>
            </div>

            <!-- Dining Zone Cards with Small Preview Pictures -->
            <div data-field="dining_area_id" :data-error="Boolean(fieldErrors.dining_area_id)" class="scroll-mt-28">
              <label class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-3">
                Dining Zone
              </label>
              <div v-if="isLoadingInit && !diningAreas.length" role="status" aria-label="Loading dining zones" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div v-for="n in 4" :key="`zone-skel-${n}`" class="p-3.5 rounded-sm bg-obsidian-950/80 border border-white/15 flex items-center gap-3.5">
                  <SkeletonBlock class="w-20 h-20 sm:w-24 sm:h-24 rounded-sm flex-shrink-0" />
                  <div class="flex-1 space-y-2.5">
                    <SkeletonBlock class="h-4 w-36" />
                    <SkeletonBlock class="h-3 w-28" />
                  </div>
                </div>
              </div>
              <div
                v-else
                class="grid grid-cols-1 sm:grid-cols-2 gap-3.5 transition-colors"
                :class="fieldErrors.dining_area_id ? 'p-2.5 -m-2.5 rounded-sm border border-rose-500/70 bg-rose-950/15' : ''"
              >
                <button
                  v-for="area in diningAreas"
                  :key="area.id"
                  type="button"
                  :disabled="!area.active_tables_count"
                  @click="selectDiningArea(area)"
                  class="group lux-btn text-left p-3 sm:p-3.5 rounded-sm border flex items-center gap-3.5 sm:gap-4 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
                  :class="selectedAreaId === area.id
                    ? 'bg-white/[0.1] border-white ring-1 ring-white/40'
                    : fieldErrors.dining_area_id
                      ? 'bg-obsidian-950/80 border-rose-500/50 hover:border-white/50'
                      : 'bg-obsidian-950/80 border-white/15 hover:bg-white/[0.05] hover:border-white/45'"
                >
                  <!-- Small Table Preview Photo -->
                  <div class="w-20 h-20 sm:w-24 sm:h-24 rounded-sm overflow-hidden bg-obsidian-900 border border-white/20 flex-shrink-0">
                    <img
                      :src="getAreaPreviewImage(area)"
                      :alt="area.name"
                      loading="lazy"
                      decoding="async"
                      class="w-full h-full object-cover object-center group-hover:scale-105 transition-transform duration-300"
                    />
                  </div>

                  <!-- Area Details -->
                  <div class="min-w-0 flex-1 space-y-1.5">
                    <div class="font-alegreya text-[17px] sm:text-[18px] text-white font-medium leading-snug">
                      {{ area.name }}
                    </div>
                    <div class="font-mono text-xs text-white/90 tabular-nums">
                      ₱{{ Number(area.required_table_deposit).toLocaleString() }} <span class="font-sans text-[11px] text-white/60">table charge</span>
                    </div>
                    <div
                      class="inline-flex items-center gap-1.5 text-xs font-sans"
                      :class="area.active_tables_count && area.max_capacity ? 'text-white/75' : 'text-rose-300/85'"
                    >
                      <Users class="w-3.5 h-3.5 flex-shrink-0" :class="area.active_tables_count && area.max_capacity ? 'text-white/55' : 'text-rose-300/75'" />
                      <span>{{ area.active_tables_count && area.max_capacity ? `Max ${area.max_capacity} seats` : 'Unavailable' }}</span>
                    </div>
                  </div>
                </button>
              </div>
              <FormFieldMessage id="reserve-zone-msg" :error="fieldErrors.dining_area_id" />
            </div>

            <!-- Dining Date & Guest Count -->
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-5">
              <div data-field="reservation_date" :data-error="Boolean(diningDateMessage)" class="scroll-mt-28">
                <label for="dining-date" class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-2">
                  Dining Date
                </label>
                <input
                  v-model="selectedDate"
                  :min="tomorrowStr"
                  :max="maxDateStr"
                  id="dining-date" type="date" required
                  :aria-invalid="Boolean(diningDateMessage)"
                  :aria-describedby="diningDateMessage ? 'dining-date-error' : undefined"
                  @blur="onFieldBlur('reservation_date', step1Validators.reservation_date)"
                  @input="onFieldInput('reservation_date', step1Validators.reservation_date)"
                  class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm font-mono text-white [color-scheme:dark] focus:outline-none transition-colors"
                  :class="diningDateMessage ? 'border-rose-500 focus:border-rose-400' : 'border-white/20 focus:border-white/75'"
                />
                <FormFieldMessage id="dining-date-error" :error="diningDateMessage" />
              </div>
              <div data-field="guest_count" :data-error="Boolean(fieldErrors.guest_count)">
                <label for="reserve-guest-count" class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-2">
                  Guest Count
                </label>
                <LuxSelect
                  id="reserve-guest-count"
                  v-model="guestCount"
                  placeholder="Choose"
                  aria-label="Guest Count"
                  :aria-describedby="fieldErrors.guest_count ? 'reserve-guest-count-msg' : undefined"
                  :disabled="!selectedAreaId"
                  :error="Boolean(fieldErrors.guest_count)"
                  @blur="onFieldBlur('guest_count', step1Validators.guest_count)"
                  @change="onFieldInput('guest_count', step1Validators.guest_count)"
                  :options="guestCountOptions.map(opt => ({
                    value: opt.value,
                    label: opt.disabled ? `${opt.label} (Unavailable)` : opt.label,
                    disabled: opt.disabled,
                  }))"
                  trigger-class="rounded-sm !px-3.5 !py-2.5 text-sm border-white/20"
                />
                <FormFieldMessage id="reserve-guest-count-msg" :error="fieldErrors.guest_count" />
              </div>
            </div>

            <!-- Seating Time Slot -->
            <div data-field="time_slot" :data-error="Boolean(fieldErrors.time_slot)" class="scroll-mt-28">
              <label class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-2">
                <span v-if="isCheckingSlots" role="status" class="sr-only">Checking availability</span>
                Seating Time Slot
              </label>
              <div
                v-if="dateIssue" role="status" class="p-4 rounded-sm border border-rose-400/50 bg-rose-950/30 text-sm text-rose-200">
                Choose a valid dining date above to see seating times.
              </div>
              <div
                v-else-if="!selectedAreaId"
                class="p-4 rounded-sm bg-obsidian-950/80 border text-sm text-white/75"
                :class="fieldErrors.time_slot ? 'border-rose-500/70' : 'border-white/15'"
              >
                Select a dining zone above to check open seating slots.
              </div>
              <div v-else-if="!guestCount" class="p-4 rounded-sm bg-obsidian-950/80 border border-white/15 text-sm text-white/75">
                Choose a guest count to see open seating times.
              </div>
              <div v-else-if="isCheckingSlots" role="status" aria-label="Checking seating availability" class="flex flex-wrap gap-2.5">
                <div
                  v-for="n in 6"
                  :key="`slot-skel-${n}`"
                  class="h-10 w-36 rounded-sm bg-obsidian-950/80 border border-white/15 px-3 flex items-center justify-center"
                >
                  <SkeletonBlock class="h-3 w-24" />
                </div>
              </div>
              <div v-else-if="slotError" class="text-xs sm:text-sm rounded-sm text-rose-200 bg-rose-950/50 border border-rose-400/45 px-4 py-3">
                {{ slotError }}
              </div>
              <p v-else-if="!availabilitySlots.some(slot => slot.is_available)" role="status" class="rounded-sm border border-rose-400/60 bg-rose-950/25 p-4 text-sm text-rose-200">
                No seating times are available. Choose another date or dining zone.
              </p>
              <div
                v-else
                class="flex flex-wrap gap-2.5 transition-colors"
                :class="fieldErrors.time_slot ? 'p-2.5 rounded-sm border border-rose-500/70 bg-rose-950/15' : ''"
              >
                <button
                  v-for="slot in availabilitySlots"
                  :key="slot.time_slot"
                  :disabled="!slot.is_available"
                  @click="selectedSlot = slot.time_slot; clearFieldError('time_slot')"
                  type="button"
                  class="lux-btn px-4 py-2.5 rounded-sm text-xs sm:text-[13px] font-mono border disabled:opacity-35 disabled:cursor-not-allowed transition-colors"
                  :class="selectedSlot === slot.time_slot
                    ? 'bg-white text-obsidian-950 font-semibold border-white'
                    : 'bg-obsidian-950/80 text-white/90 border-white/20 hover:border-white/60 hover:text-white'"
                >
                  {{ slot.display_time }} ({{ slot.remaining_tables }} left)
                </button>
              </div>
              <FormFieldMessage id="reserve-slot-msg" :error="!dateIssue ? fieldErrors.time_slot : ''" />
            </div>

            <!-- Special Requests -->
            <div>
              <label class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-2">
                Allergies / Special Requests (Optional)
              </label>
              <div class="relative">
                <textarea
                  ref="specialRequestsRef"
                  v-model="specialRequests"
                  :maxlength="SPECIAL_REQUESTS_LIMIT"
                  rows="2"
                  @input="resizeSpecialRequests"
                  placeholder="Allergies, anniversary celebration, or seating preference"
                  class="w-full resize-none overflow-hidden rounded-sm bg-obsidian-950/90 border border-white/20 px-3.5 py-2.5 pb-7 text-sm text-white leading-relaxed break-words focus:outline-none focus:border-white/75 placeholder:text-white/45 transition-colors"
                ></textarea>
                <span
                  class="pointer-events-none absolute bottom-2 right-3 text-[11px] font-mono"
                  :class="specialRequests.length >= SPECIAL_REQUESTS_LIMIT ? 'text-amber-300 font-semibold' : 'text-white/60'"
                >
                  {{ specialRequests.length }}/{{ SPECIAL_REQUESTS_LIMIT }}
                </span>
              </div>
            </div>
          </div>

          <!-- STEP 2: Optional Multi-Item Pre-Order (Kiosk Flow) -->
          <div v-else-if="currentStep === 2" key="step-2" class="space-y-6">
            <div class="flex items-center justify-between gap-4">
              <button
                :disabled="checkingCheckout" @click="draftItem = null; foodReviewNotice = null; currentStep = 1; checkSlots()"
                type="button"
                class="font-sans text-[11px] uppercase tracking-[0.2em] text-white/75 hover:text-white inline-flex items-center gap-1.5 transition-colors"
              >
                <ArrowLeft class="w-4 h-4" />
                <span>Back</span>
              </button>
              <button
                v-if="selectedItems.length > 0"
                @click="selectedItems = []; foodReviewNotice = null"
                type="button"
                class="text-[11px] font-sans uppercase tracking-[0.18em] text-white/80 hover:text-white underline flex-shrink-0"
              >
                Clear All ({{ totalOrderItemsCount }})
              </button>
            </div>

            <div class="pb-4 border-b border-white/15">
              <h2 class="font-bacasime text-2xl sm:text-[1.65rem] tracking-[0.06em] text-white leading-tight">
                Pre-Order Dishes &amp; Drinks (Optional)
              </h2>
              <p class="font-alegreya text-[15px] text-white/75 mt-1.5">
                Select a dish to customize notes and doneness, then add it to your table order.
              </p>
            </div>

            <Transition name="alert-slide" mode="out-in">
              <div
                v-if="foodReviewNotice"
                key="food-review-notice"
                data-field="stock"
                data-error="true"
                role="alert"
                class="scroll-mt-28 p-4 border text-xs space-y-2"
                :class="foodReviewNotice.tone === 'warning'
                  ? 'bg-brass-400/10 border-brass-400/50 text-ivory'
                  : 'bg-rose-950/60 border-rose-500/50 text-rose-200'"
              >
                <div class="flex items-start justify-between gap-3">
                  <div class="flex items-start gap-2.5 min-w-0">
                    <AlertTriangle v-if="foodReviewNotice.tone === 'warning'" class="w-4 h-4 text-brass-300 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <AlertCircle v-else class="w-4 h-4 text-rose-400 flex-shrink-0 mt-0.5" aria-hidden="true" />
                    <div class="space-y-1.5 min-w-0">
                      <p class="font-sans text-[10px] font-semibold uppercase tracking-[0.2em]" :class="foodReviewNotice.tone === 'warning' ? 'text-brass-200' : 'text-rose-200'">
                        {{ foodReviewNotice.title }}
                      </p>
                      <ul class="space-y-1 list-disc pl-4 font-mono text-[11px] break-words" :class="foodReviewNotice.tone === 'warning' ? 'text-ivory/90' : 'text-rose-100'">
                        <li v-for="(line, idx) in foodReviewNotice.items" :key="`notice-${idx}`">{{ line }}</li>
                      </ul>
                      <p class="font-alegreya text-sm leading-snug" :class="foodReviewNotice.tone === 'warning' ? 'text-ivory/75' : 'text-rose-200/85'">
                        {{ foodReviewNotice.hint }}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Dismiss reminder"
                    @click="foodReviewNotice = null"
                    class="p-1 text-ivory/50 hover:text-ivory flex-shrink-0 transition-colors"
                  >
                    <X class="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
              <div
                v-else-if="fieldErrors.stock"
                key="stock-error"
                data-field="stock"
                data-error="true"
                role="alert"
                class="scroll-mt-28 p-4 rounded-sm bg-rose-950/60 border border-rose-400/45 text-rose-100 text-xs sm:text-sm"
              >
                {{ fieldErrors.stock }}
              </div>
            </Transition>

            <!-- Category Filter Underline Tabs -->
            <div v-if="loadingDishList && !categories.length" class="flex flex-wrap items-center gap-4 border-b border-white/15 pb-3">
              <SkeletonBlock v-for="n in 4" :key="`cat-skel-${n}`" class="h-5 w-20" />
            </div>
            <div v-else class="flex flex-wrap items-center gap-6 border-b border-white/15 font-sans text-[11px] uppercase tracking-[0.2em]">
              <button
                v-for="cat in categories"
                :key="cat.id"
                type="button"
                @click="activeCategoryFilter = cat.id"
                class="pb-3 border-b-2 -mb-px transition-colors whitespace-nowrap"
                :class="Number(activeCategoryFilter) === Number(cat.id)
                  ? 'border-white text-white font-semibold'
                  : 'border-transparent text-white/60 hover:text-white'"
              >
                {{ cat.name }}
              </button>
            </div>

            <div v-if="loadingDishList" role="status" aria-label="Loading dishes" class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div v-for="n in 4" :key="`dish-skel-${n}`" class="p-3.5 rounded-sm bg-obsidian-950/80 border border-white/15 flex items-center gap-3.5">
                <SkeletonBlock class="w-16 h-16 rounded-sm flex-shrink-0" />
                <div class="space-y-2 flex-1 min-w-0">
                  <SkeletonBlock class="h-4 w-3/4" />
                  <SkeletonBlock class="h-3 w-20" />
                </div>
              </div>
            </div>

            <div v-else-if="filteredMenuDishes.length === 0" class="py-12 px-4 rounded-sm flex flex-col items-center justify-center text-center border border-white/15 bg-obsidian-950/80 space-y-3">
              <UtensilsCrossed class="w-7 h-7 text-white/40" />
              <p class="text-sm text-white/75">
                {{ menuItems.length === 0 ? 'Menu items could not be loaded yet.' : 'No dishes available in this category.' }}
              </p>
              <button
                type="button"
                @click="ensureMenuLoaded(true)"
                :disabled="isLoadingMenu"
                class="lux-btn px-4 py-2 rounded-sm border border-white/25 bg-white/[0.04] font-sans text-[10px] uppercase tracking-[0.2em] text-white hover:border-white/65 inline-flex items-center gap-1.5 disabled:opacity-50"
                :aria-busy="isLoadingMenu"
              >
                <Loader2 v-if="isLoadingMenu" class="w-3.5 h-3.5 animate-spin" />
                <span>{{ isLoadingMenu ? 'Reloading menu...' : 'Reload Menu' }}</span>
              </button>
            </div>

            <div v-else class="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-80 overflow-y-auto pr-1">
              <button
                v-for="dish in filteredMenuDishes"
                :key="dish.id"
                type="button"
                :disabled="isDishSoldOut(dish) || getDishAvailableToAdd(dish.id) <= 0"
                @click="selectDishForConfig(dish)"
                class="lux-btn text-left p-3.5 rounded-sm border flex items-center justify-between gap-3 transition-colors"
                :class="isDishSoldOut(dish)
                  ? 'bg-obsidian-950/40 border-rose-400/25 text-white/45 opacity-60 cursor-not-allowed'
                  : getDishAvailableToAdd(dish.id) <= 0
                    ? 'bg-white/[0.06] border-white/35 text-white opacity-80 cursor-not-allowed'
                    : draftItem?.menu_item_id === dish.id
                      ? 'bg-white/[0.1] border-white text-white cursor-pointer'
                      : getDishOrderQuantity(dish.id) > 0
                        ? 'bg-white/[0.06] border-white/50 text-white hover:border-white cursor-pointer'
                        : 'bg-obsidian-950/80 border-white/15 text-white hover:bg-white/[0.05] hover:border-white/45 cursor-pointer'"
              >
                <div class="flex items-center gap-3.5 min-w-0">
                  <div class="w-16 h-16 rounded-sm bg-obsidian-900 border border-white/20 overflow-hidden flex-shrink-0 flex items-center justify-center">
                    <DishPhoto :key="dish.image_url" icon-class="w-4 h-4 text-white/35"
                      v-if="dish.image_url && brokenDishImages[dish.id] !== dish.image_url"
                      :src="dish.image_url"
                      :alt="dish.name"
                      loading="lazy"
                      decoding="async"
                      @error="markBrokenDish(dish)"
                      class="w-full h-full object-cover"
                    />
                    <UtensilsCrossed v-else class="w-5 h-5 text-white/35" />
                  </div>
                  <div class="min-w-0 space-y-1">
                    <div class="font-alegreya text-[16px] text-white truncate leading-snug">{{ dish.name }}</div>
                    <div class="flex items-center gap-2 flex-wrap">
                      <span class="text-xs text-white/90 font-mono font-medium tabular-nums">₱{{ Number(dish.price).toLocaleString() }}</span>
                      <span
                        v-if="!isDishSoldOut(dish) && dish.stock_remaining !== null && dish.stock_remaining !== undefined && Number(dish.stock_remaining) <= 5"
                        class="text-[11px] font-mono text-white/70"
                      >
                        • {{ dish.stock_remaining }} left
                      </span>
                    </div>
                  </div>
                </div>

                <span
                  v-if="isDishSoldOut(dish)"
                  class="px-2.5 py-1 rounded-none bg-rose-500/25 border border-rose-400/60 text-rose-100 text-[10px] leading-none font-sans font-medium flex-shrink-0"
                >
                  Out of Stock
                </span>
                <span
                  v-else-if="getDishOrderQuantity(dish.id) > 0"
                  class="min-w-[1.85rem] h-7 px-2.5 rounded-sm bg-white text-obsidian-950 text-xs leading-none font-sans font-semibold tabular-nums inline-flex items-center justify-center flex-shrink-0"
                >
                  {{ getDishOrderQuantity(dish.id) }}x{{ getDishAvailableToAdd(dish.id) <= 0 ? ' max' : '' }}
                </span>
              </button>
            </div>

            <!-- Kiosk Item Configurator (Draft before Add Item) -->
            <Transition name="panel-reveal" mode="out-in">
            <div v-if="draftItem" :key="draftItem.menu_item_id" class="p-4 sm:p-5 rounded-sm bg-obsidian-950/90 border border-white/25 space-y-4 text-xs">
              <div class="flex items-center justify-between gap-3">
                <div class="min-w-0">
                  <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-white/70">
                    Customize Item
                    <span v-if="getDishById(draftItem.menu_item_id)?.stock_remaining != null" class="text-white/60 font-mono normal-case tracking-normal">
                      • {{ getDishAvailableToAdd(draftItem.menu_item_id) }} available
                    </span>
                  </div>
                  <div class="font-alegreya text-lg text-white truncate mt-0.5">{{ draftItem.name }}</div>
                </div>
                <div class="flex items-center gap-3 flex-shrink-0">
                  <div class="inline-flex items-center rounded-sm border border-white/25 bg-obsidian-900 divide-x divide-white/15">
                    <button type="button" @click="adjustDraftQuantity(-1)" :disabled="draftItem.quantity <= 1" class="p-2 text-white/75 hover:text-white disabled:opacity-30">
                      <Minus class="w-3.5 h-3.5" />
                    </button>
                    <span class="px-3 font-mono text-xs text-white tabular-nums">{{ draftItem.quantity }}</span>
                    <button type="button" @click="adjustDraftQuantity(1)" :disabled="draftItem.quantity >= getDishAvailableToAdd(draftItem.menu_item_id)" class="p-2 text-white/75 hover:text-white disabled:opacity-30">
                      <Plus class="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <span class="font-mono text-sm font-semibold text-white tabular-nums">
                    ₱{{ (Number(draftItem.price) * Number(draftItem.quantity)).toLocaleString() }}
                  </span>
                </div>
              </div>

              <div class="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div v-if="isSteakCategory(draftItem.category_id)">
                  <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">
                    Broiler Doneness
                  </label>
                  <LuxSelect
                    v-model="draftItem.cooking_preference"
                    :options="donenessOptions"
                    trigger-class="rounded-sm bg-obsidian-900 border-white/20 py-2.5 text-sm"
                  />
                </div>
                <div :class="isSteakCategory(draftItem.category_id) ? '' : 'sm:col-span-2'">
                  <label class="block text-[10px] font-sans uppercase tracking-[0.2em] text-white/75 mb-1.5">
                    Note (Optional)
                  </label>
                  <input
                    v-model="draftItem.special_instructions"
                    type="text"
                    placeholder="e.g. Carve tableside or chill prior"
                    class="w-full rounded-sm bg-obsidian-900 border border-white/20 px-3 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/70 transition-colors"
                  />
                </div>
              </div>

              <div class="pt-1 flex items-center justify-end gap-2.5">
                <button
                  type="button"
                  @click="draftItem = null"
                  class="lux-btn px-4 py-2 rounded-sm border border-white/20 font-sans text-[10px] uppercase tracking-[0.2em] text-white/75 hover:text-white hover:border-white/50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  @click="confirmAddItem"
                  class="lux-btn px-5 py-2 rounded-sm bg-white text-obsidian-950 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-200"
                >
                  Add Item — ₱{{ (Number(draftItem.price) * Number(draftItem.quantity)).toLocaleString() }}
                </button>
              </div>
            </div>
            <div v-else key="draft-hint" class="p-4 rounded-sm border border-dashed border-white/20 bg-obsidian-950/60 text-xs sm:text-[13px] text-white/70 text-center">
              Select any dish above to customize quantity, doneness, or notes, then click <span class="text-white font-semibold">Add Item</span>.
            </div>
            </Transition>
          </div>

          <!-- STEP 3: Simulated Card Payment -->
          <div v-else-if="currentStep === 3" key="step-3" class="space-y-6">
            <div class="flex items-center justify-between gap-4">
              <button
                @click="editCheckout"
                type="button"
                :disabled="isSubmitting || checkingCheckout"
                class="font-sans text-[11px] uppercase tracking-[0.2em] text-white/75 hover:text-white inline-flex items-center gap-1.5 transition-colors disabled:opacity-40"
                :aria-busy="checkingCheckout"
              >
                <ArrowLeft class="w-4 h-4" />
                <span>Back</span>
              </button>
            </div>

            <div class="pb-4 border-b border-white/15">
              <div class="flex items-center gap-2 text-white/75 mb-1.5">
                <CreditCard class="w-4 h-4" />
                <span class="text-[10px] font-sans uppercase tracking-[0.24em]">Simulated Card Checkout</span>
              </div>
              <h2 class="font-bacasime text-2xl sm:text-[1.65rem] tracking-[0.06em] text-white leading-tight">
                Guest &amp; Payment Details
              </h2>
              <p class="font-alegreya text-[15px] text-white/75 mt-1.5 leading-relaxed">
                The ₱{{ Number(requiredDeposit).toLocaleString() }} table charge is separate from any optional food pre-order. Payment confirms your table immediately and issues your digital receipt.
              </p>
            </div>

            <Transition name="alert-slide">
              <div v-if="fieldErrors.submit" role="alert" :data-error="true" class="scroll-mt-28 p-4 rounded-sm bg-rose-950/55 border border-rose-400/50 text-rose-100 text-xs sm:text-sm font-medium leading-relaxed flex items-start gap-2.5">
                <AlertCircle class="w-4 h-4 text-rose-300 flex-shrink-0 mt-0.5" aria-hidden="true" />
                <span>{{ fieldErrors.submit }}</span>
              </div>
            </Transition>

            <!-- Demonstration & Policy Notice -->
            <div class="p-4 sm:p-5 rounded-sm bg-white/[0.04] border border-white/20 space-y-2.5 text-xs">
              <div class="flex items-start gap-3">
                <AlertTriangle class="w-4 h-4 text-amber-300 flex-shrink-0 mt-0.5" />
                <div class="space-y-1">
                  <p class="font-sans text-[10px] font-semibold uppercase tracking-[0.2em] text-amber-200">
                    Demonstration Only: Do Not Enter Real Card Information
                  </p>
                  <p class="font-alegreya text-[15px] text-white/85 leading-relaxed">
                    This reservation checkout simulates an online payment gateway for demonstration purposes. Enter any random 9-digit number and 4-digit CVV below. No real card is charged and card numbers are never stored in our database.
                  </p>
                </div>
              </div>
              <div class="pt-2.5 border-t border-white/15 text-xs text-white/80">
                <strong class="text-white">Reservation Policy:</strong> Confirmed bookings are non-refundable and cannot be cancelled or rescheduled by guests.
              </div>
            </div>

            <div class="space-y-4">
              <!-- Guest Attending Name -->
              <div data-field="attendee_name" :data-error="Boolean(fieldErrors.attendee_name)" class="scroll-mt-28">
                <label for="attendee-name" class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-2">
                  Name of Guest Attending the Table <span class="text-rose-400">*</span>
                </label>
                <input
                  id="attendee-name"
                  :value="attendeeName"
                  type="text"
                  name="table_attendee_name"
                  autocomplete="off"
                  maxlength="120"
                  placeholder="e.g. Juan Dela Cruz"
                  :aria-invalid="Boolean(fieldErrors.attendee_name)"
                  aria-describedby="attendee-name-msg"
                  @blur="onFieldBlur('attendee_name', step3Validators.attendee_name)"
                  @input="handleAttendeeNameInput"
                  class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm text-white placeholder:text-white/40 focus:outline-none transition-colors"
                  :class="fieldErrors.attendee_name ? 'border-rose-500 ring-1 ring-rose-500/50 bg-rose-950/20' : 'border-white/20 focus:border-white/75'"
                />
                <FormFieldMessage
                  id="attendee-name-msg"
                  :error="fieldErrors.attendee_name"
                  helper="This name will be verified by our host desk. Please bring an ID matching this name."
                />
              </div>

              <!-- 9-Digit Card Number + 4-Digit CVV -->
              <div class="grid grid-cols-1 sm:grid-cols-12 gap-4">
                <div data-field="demo_card_number" :data-error="Boolean(fieldErrors.demo_card_number)" class="sm:col-span-8 scroll-mt-28">
                  <label for="demo-card-input" class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-2">
                    Card Number (9 Digits — Random Numbers Only) <span class="text-rose-400">*</span>
                  </label>
                  <input
                    id="demo-card-input"
                    :value="formattedDemoCard"
                    type="text"
                    inputmode="numeric"
                    name="sim_account_digits"
                    autocomplete="off"
                    maxlength="15"
                    placeholder="123 - 456 - 789"
                    :aria-invalid="Boolean(fieldErrors.demo_card_number)"
                    aria-describedby="demo-card-msg"
                    @blur="onFieldBlur('demo_card_number', step3Validators.demo_card_number)"
                    @input="handleDemoCardInput"
                    class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm font-mono tracking-[0.14em] text-white placeholder:text-white/40 focus:outline-none transition-colors"
                    :class="fieldErrors.demo_card_number ? 'border-rose-500 ring-1 ring-rose-500/50 bg-rose-950/20' : 'border-white/20 focus:border-white/75'"
                  />
                  <FormFieldMessage
                    id="demo-card-msg"
                    :error="fieldErrors.demo_card_number"
                    :helper="`${demoCardDigits.length}/9 digits • Non-standard format so real 16-digit cards cannot be entered.`"
                  />
                </div>

                <div data-field="demo_cvv" :data-error="Boolean(fieldErrors.demo_cvv)" class="sm:col-span-4 scroll-mt-28">
                  <label for="demo-cvv-input" class="block text-[11px] font-sans uppercase tracking-[0.2em] text-white/80 mb-2">
                    CVV (4 Digits) <span class="text-rose-400">*</span>
                  </label>
                  <input
                    id="demo-cvv-input"
                    :value="demoCvv"
                    type="text"
                    inputmode="numeric"
                    name="sim_verify_digits"
                    autocomplete="off"
                    maxlength="4"
                    placeholder="1234"
                    :aria-invalid="Boolean(fieldErrors.demo_cvv)"
                    aria-describedby="demo-cvv-msg"
                    @blur="onFieldBlur('demo_cvv', step3Validators.demo_cvv)"
                    @input="handleDemoCvvInput"
                    class="w-full rounded-sm bg-obsidian-950/90 border px-3.5 py-2.5 text-sm font-mono tracking-[0.2em] text-white placeholder:text-white/40 focus:outline-none transition-colors"
                    :class="fieldErrors.demo_cvv ? 'border-rose-500 ring-1 ring-rose-500/50 bg-rose-950/20' : 'border-white/20 focus:border-white/75'"
                  />
                  <FormFieldMessage
                    id="demo-cvv-msg"
                    :error="fieldErrors.demo_cvv"
                    :helper="`${demoCvv.length}/4 digits`"
                  />
                </div>
              </div>
            </div>
          </div>
          </Transition>
        </div>

        <!-- Sticky Summary Sidebar -->
        <div class="lg:col-span-4 space-y-3.5 lg:sticky lg:top-28">
          <aside class="rounded-sm bg-white/[0.04] border border-white/20 overflow-hidden shadow-xl">
            <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>
            <div class="p-6 space-y-4">
              <div class="flex items-center gap-2 text-white border-b border-white/15 pb-3.5">
                <ShieldCheck class="w-4 h-4 text-white/80" />
                <h2 class="font-bacasime text-base tracking-[0.14em] uppercase">Booking Summary</h2>
              </div>

              <!-- Small Selected Zone Preview inside Summary -->
              <div v-if="selectedArea" class="flex items-center gap-3 p-2.5 rounded-sm bg-obsidian-950/80 border border-white/15">
                <img
                  :src="getAreaPreviewImage(selectedArea)"
                  :alt="selectedArea.name"
                  class="w-14 h-14 rounded-sm object-cover border border-white/15 flex-shrink-0"
                />
                <div class="min-w-0">
                  <div class="text-[10px] font-sans uppercase tracking-[0.18em] text-white/60">Selected Zone</div>
                  <div class="font-alegreya text-[15px] text-white font-medium truncate">{{ selectedArea.name }}</div>
                </div>
              </div>

              <div class="space-y-3 text-xs sm:text-[13px]">
                <div v-if="!selectedArea" class="flex items-start justify-between gap-2">
                  <span class="text-white/70">Dining Zone</span>
                  <span class="font-alegreya text-[15px] text-white/85 text-right">Not chosen yet</span>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-white/70 inline-flex items-center gap-1.5"><Calendar class="w-3.5 h-3.5 text-white/60" /> Schedule</span>
                  <span class="font-mono text-white text-right">{{ selectedDate }} • {{ selectedSlotDisplay || 'Select slot' }}</span>
                </div>
                <div class="flex items-center justify-between gap-2">
                  <span class="text-white/70 inline-flex items-center gap-1.5"><Users class="w-3.5 h-3.5 text-white/60" /> Party Size</span>
                  <span class="font-mono text-white">{{ !guestCount ? 'Choose' : guestCount === 1 ? '1 Guest' : `${guestCount} Guests` }}</span>
                </div>

                <div class="pt-3 border-t border-white/15 space-y-2.5">
                  <div class="flex justify-between">
                    <span class="text-white/70">Table Charge</span>
                    <span class="font-mono text-white tabular-nums">{{ selectedArea ? `₱${Number(requiredDeposit).toLocaleString()}` : '₱1,500' }}</span>
                  </div>
                  <TransitionGroup name="list-row" tag="div" class="space-y-2.5">
                    <div
                      v-for="entry in selectedItems.slice(0, SUMMARY_PREVIEW_LIMIT)"
                      :key="entry.lineKey || entry.menu_item_id"
                      class="space-y-1 text-white/90"
                    >
                      <div class="flex justify-between gap-2 items-start">
                        <span class="min-w-0 truncate">
                          <span class="font-semibold text-white">{{ entry.quantity }}x</span> {{ entry.name }}<span v-if="entry.cooking_preference" class="text-white/65"> ({{ entry.cooking_preference }})</span>
                        </span>
                        <span class="font-mono flex-shrink-0 tabular-nums">₱{{ (Number(entry.price) * Number(entry.quantity)).toLocaleString() }}</span>
                      </div>
                      <div v-if="entry.special_instructions" class="text-[11px] text-white/65 italic truncate pl-2">
                        Note: {{ entry.special_instructions }}
                      </div>
                      <div v-if="currentStep === 2" class="flex items-center justify-end gap-1.5 pt-0.5">
                        <div class="inline-flex items-center rounded-sm border border-white/20 bg-obsidian-950">
                          <button type="button" @click="adjustQuantity(entry, -1)" class="p-1 text-white/75 hover:text-white">
                            <Minus class="w-2.5 h-2.5" />
                          </button>
                          <span class="px-2 font-mono text-[11px] text-white tabular-nums">{{ entry.quantity }}</span>
                          <button type="button" @click="adjustQuantity(entry, 1)" :disabled="getDishAvailableToAdd(entry.menu_item_id) <= 0" class="p-1 text-white/75 hover:text-white disabled:opacity-30">
                            <Plus class="w-2.5 h-2.5" />
                          </button>
                        </div>
                        <button type="button" @click="adjustQuantity(entry, -99)" class="p-1 text-rose-300 hover:text-rose-200" title="Remove">
                          <Trash2 class="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                  </TransitionGroup>
                  <button
                    v-if="selectedItems.length > SUMMARY_PREVIEW_LIMIT"
                    type="button"
                    @click="showAllSummaryItems = true"
                    class="lux-btn w-full py-2 rounded-sm border border-white/20 bg-white/[0.04] text-white font-sans text-[10px] uppercase tracking-[0.2em] hover:border-white/55"
                  >
                    View All ({{ selectedItems.length }} Lines • {{ totalOrderItemsCount }} Items)
                  </button>
                </div>

                <div class="pt-3.5 border-t border-white/15 flex items-center justify-between">
                  <span class="text-[11px] font-sans font-semibold uppercase tracking-[0.2em] text-white/80">Total Due</span>
                  <span class="font-mono text-xl font-semibold text-white tabular-nums">₱{{ totalInitialPayment.toLocaleString() }}</span>
                </div>
              </div>
            </div>
          </aside>

          <!-- Primary Step CTA below the receipt -->
          <button
            v-if="currentStep === 1"
            type="button"
            @click="goToStep2"
            :disabled="isCheckingSlots || isLoadingInit"
            :aria-busy="isCheckingSlots"
            class="lux-btn w-full px-6 py-3.5 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-200 inline-flex items-center justify-center gap-2 disabled:opacity-40 shadow-sm"
          >
            <Loader2 v-if="isCheckingSlots" class="w-4 h-4 animate-spin" />
            <span>{{ isCheckingSlots ? 'Checking availability...' : 'Continue →' }}</span>
          </button>

          <button
            v-else-if="currentStep === 2"
            type="button"
            @click="goToStep3" :disabled="checkingCheckout" :aria-busy="checkingCheckout" aria-live="polite"
            class="lux-btn w-full px-6 py-3.5 rounded-sm font-sans text-[11px] font-semibold uppercase tracking-[0.22em] inline-flex items-center justify-center gap-2 disabled:opacity-55"
            :class="selectedItems.length > 0
              ? 'bg-white text-obsidian-950 hover:bg-brass-200'
              : 'bg-white/[0.06] border border-white/30 text-white hover:bg-white hover:text-obsidian-950 hover:border-white'"
          >
            <Loader2 v-if="checkingCheckout" class="w-4 h-4 animate-spin" />
            <span>
              {{ checkingCheckout
                ? 'Checking availability...'
                : selectedItems.length > 0
                  ? `Continue (${totalOrderItemsCount} ${totalOrderItemsCount === 1 ? 'Item' : 'Items'}) →`
                  : 'Skip Food & Continue →' }}
            </span>
          </button>

          <button
            v-else-if="currentStep === 3"
            type="button"
            @click="handleOpenDemoConfirmation"
            :disabled="isSubmitting"
            :aria-disabled="!isCheckoutFormReady || isSubmitting"
            class="lux-btn w-full px-6 py-3.5 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold uppercase tracking-[0.22em] inline-flex items-center justify-center gap-2 disabled:opacity-55"
            :class="!isCheckoutFormReady && !isSubmitting
              ? 'opacity-50 cursor-pointer hover:opacity-70'
              : 'hover:bg-brass-200'"
            :aria-busy="isSubmitting"
          >
            <Loader2 v-if="isSubmitting" class="w-4 h-4 animate-spin" />
            <span>{{ isSubmitting ? 'Processing payment...' : 'Submit Reservation →' }}</span>
          </button>
        </div>
      </div>
    </section>

    <!-- All Pre-Ordered Items Modal -->
    <Transition name="lux-modal">
      <div
        v-if="showAllSummaryItems && selectedItems.length > 0"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85 backdrop-blur-sm"
        @click="showAllSummaryItems = false"
      >
        <div class="lux-modal-panel w-full max-w-md rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden max-h-[85vh] flex flex-col" @click.stop>
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>
        <div class="px-6 py-4 border-b border-white/15 flex items-center justify-between">
          <div>
            <div class="text-[10px] font-sans uppercase tracking-[0.22em] text-white/60">Booking Pre-Order</div>
            <h3 class="font-bacasime text-xl tracking-[0.06em] text-white mt-0.5">All Pre-Ordered Items ({{ totalOrderItemsCount }})</h3>
          </div>
          <button type="button" @click="showAllSummaryItems = false" class="p-1.5 text-white/60 hover:text-white transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>
        <div class="p-6 overflow-y-auto space-y-2.5 text-xs">
          <div
            v-for="entry in selectedItems"
            :key="`all-${entry.lineKey || entry.menu_item_id}`"
            class="p-3.5 rounded-sm bg-white/[0.04] border border-white/15 space-y-1.5"
          >
            <div class="flex justify-between gap-2 text-white">
              <span><strong class="font-mono">{{ entry.quantity }}x</strong> {{ entry.name }}</span>
              <span class="font-mono text-white font-semibold flex-shrink-0">₱{{ (Number(entry.price) * Number(entry.quantity)).toLocaleString() }}</span>
            </div>
            <div v-if="entry.cooking_preference || entry.special_instructions" class="text-[11px] text-emerald-200 font-mono">
              {{ [entry.cooking_preference, entry.special_instructions].filter(Boolean).join(' • ') }}
            </div>
            <div v-if="currentStep === 2" class="flex items-center justify-end gap-2 pt-0.5">
              <div class="inline-flex items-center rounded-sm border border-white/20 bg-obsidian-950">
                <button type="button" @click="adjustQuantity(entry, -1)" class="p-1 text-white/75 hover:text-white">
                  <Minus class="w-3 h-3" />
                </button>
                <span class="px-2 font-mono text-[11px] text-white">{{ entry.quantity }}</span>
                <button type="button" @click="adjustQuantity(entry, 1)" :disabled="getDishAvailableToAdd(entry.menu_item_id) <= 0" class="p-1 text-white/75 hover:text-white disabled:opacity-30">
                  <Plus class="w-3 h-3" />
                </button>
              </div>
              <button type="button" @click="adjustQuantity(entry, -99)" class="p-1 text-rose-300 hover:text-rose-200" title="Remove">
                <Trash2 class="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
        <div class="px-6 py-4 border-t border-white/15 bg-obsidian-950 flex items-center justify-between text-xs font-mono">
          <span class="font-sans text-[10px] uppercase tracking-[0.2em] text-white/70">Food Preorder</span>
          <span class="font-semibold text-white text-sm tabular-nums">₱{{ mealDepositAmount.toLocaleString() }}</span>
        </div>
      </div>
      </div>
    </Transition>

    <!-- Demonstration Payment Confirmation Modal -->
    <Transition name="lux-modal">
      <div
        v-if="showDemoConfirmModal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="demo-payment-modal-title"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/90 backdrop-blur-sm"
        @click="!isSubmitting && (showDemoConfirmModal = false)"
      >
        <div class="lux-modal-panel w-full max-w-[460px] rounded-sm bg-obsidian-900 border border-white/20 shadow-2xl overflow-hidden" @click.stop>
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-300/75 to-transparent"></div>

        <!-- Minimal Header & Total -->
        <div class="px-7 pt-6 pb-5 border-b border-white/10">
          <div class="flex items-start justify-between gap-4">
            <div>
              <p class="text-[10px] font-sans uppercase tracking-[0.24em] text-white/55">Simulated Payment Gateway</p>
              <h3 id="demo-payment-modal-title" class="font-bacasime text-2xl tracking-[0.04em] text-white leading-none mt-1.5">
                Confirm Demonstration Payment
              </h3>
            </div>
            <button
              type="button"
              :disabled="isSubmitting"
              @click="showDemoConfirmModal = false"
              class="p-1.5 -mr-1.5 text-white/55 hover:text-white transition-colors disabled:opacity-35"
              aria-label="Close confirmation"
            >
              <X class="w-4 h-4" />
            </button>
          </div>

          <div class="mt-6">
            <span class="block text-[10px] font-sans uppercase tracking-[0.22em] text-white/55">Total Due</span>
            <span class="block font-bacasime text-4xl text-white tabular-nums leading-none mt-1.5">
              ₱{{ totalInitialPayment.toLocaleString() }}
            </span>
          </div>
        </div>

        <!-- Clean Summary List -->
        <div class="px-7 py-5 border-b border-white/10 space-y-3 font-sans text-[13px]">
          <div class="flex items-center justify-between gap-4">
            <span class="text-white/60">Attending Guest</span>
            <span class="text-white font-medium text-right">{{ attendeeName.trim() }}</span>
          </div>
          <div class="flex items-center justify-between gap-4">
            <span class="text-white/60">Dining Zone</span>
            <span class="text-white font-medium text-right">{{ selectedArea?.name }}</span>
          </div>
          <div class="flex items-center justify-between gap-4">
            <span class="text-white/60">Schedule</span>
            <span class="text-white font-medium tabular-nums text-right">{{ selectedDate }} · {{ selectedSlotDisplay }}</span>
          </div>
          <div class="flex items-center justify-between gap-4">
            <span class="text-white/60">Party Size</span>
            <span class="text-white font-medium tabular-nums">{{ guestCount }} {{ guestCount === 1 ? 'Guest' : 'Guests' }}</span>
          </div>
        </div>

        <!-- Demonstration Notice & Actions -->
        <div class="px-7 pt-5 pb-7 space-y-5 font-sans">
          <div class="border-l-2 border-amber-300/65 pl-3.5 space-y-1.5">
            <p class="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-200">
              Academic Demonstration Notice
            </p>
            <p class="text-[13px] text-white/80 leading-relaxed">
              Built for demonstration only. No real card is charged and card numbers are never stored. Selecting <strong class="text-white font-semibold">Pay</strong> confirms your table, while <strong class="text-rose-200 font-semibold">Simulate Failed Payment</strong> tests a declined transaction without booking or deducting stock.
            </p>
          </div>

          <p class="text-xs text-white/55 leading-relaxed">
            Confirmed reservations are final and cannot be cancelled or refunded by guests.
          </p>

          <div class="flex flex-col-reverse sm:flex-row gap-2.5 pt-1">
            <button
              type="button"
              :disabled="isSubmitting"
              :aria-busy="isSubmitting && submittingOutcome === 'declined'"
              @click="submitDemoPayment('declined')"
              class="lux-btn flex-1 px-4 py-3 rounded-sm border border-white/20 text-rose-200 font-sans text-[11px] font-medium uppercase tracking-[0.16em] hover:border-rose-400/60 hover:bg-rose-500/10 inline-flex items-center justify-center gap-2 disabled:opacity-45"
            >
              <Loader2 v-if="isSubmitting && submittingOutcome === 'declined'" class="w-4 h-4 animate-spin" />
              <span>{{ isSubmitting && submittingOutcome === 'declined' ? 'Simulating failure...' : 'Simulate Failed Payment' }}</span>
            </button>
            <button
              type="button"
              :disabled="isSubmitting"
              :aria-busy="isSubmitting && submittingOutcome === 'approved'"
              @click="submitDemoPayment('approved')"
              class="lux-btn flex-1 px-4 py-3 rounded-sm bg-white text-obsidian-950 font-sans text-[11px] font-semibold uppercase tracking-[0.2em] hover:bg-brass-200 inline-flex items-center justify-center gap-2 disabled:opacity-45"
            >
              <Loader2 v-if="isSubmitting && submittingOutcome === 'approved'" class="w-4 h-4 animate-spin" />
              <span>{{ isSubmitting && submittingOutcome === 'approved' ? 'Processing payment...' : 'Pay' }}</span>
            </button>
          </div>
        </div>
      </div>
      </div>
    </Transition>
  </div>
</template>
