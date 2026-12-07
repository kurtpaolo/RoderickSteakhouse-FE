import { ref, onMounted, onBeforeUnmount } from 'vue'
import { restaurantDate } from '../utils/restaurantDate'

export function bookingDateError(date, minimum, maximum) {
  const range = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'Asia/Manila' })
  if (date && /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= minimum && date <= maximum) return ''
  const format = value => range.format(new Date(value + 'T00:00:00+08:00'))
  const reason = !date ? 'Enter a complete dining date.' : 'That date is outside the booking window.'
  return reason + ' Choose ' + format(minimum) + ' through ' + format(maximum) + ' (Philippine time).'
}

export function useBookingDates() {
  const tomorrowStr = ref(restaurantDate(1))
  const maxDateStr = ref(restaurantDate(90))
  let midnightTimer
  const refreshBookingDates = () => {
    tomorrowStr.value = restaurantDate(1)
    maxDateStr.value = restaurantDate(90)
    clearTimeout(midnightTimer)
    const midnight = new Date(`${tomorrowStr.value}T00:00:00+08:00`).getTime()
    midnightTimer = setTimeout(refreshBookingDates, Math.max(100, midnight - Date.now() + 50))
  }
  onMounted(() => {
    refreshBookingDates()
    window.addEventListener('focus', refreshBookingDates)
  })
  onBeforeUnmount(() => {
    clearTimeout(midnightTimer)
    window.removeEventListener('focus', refreshBookingDates)
  })
  return { tomorrowStr, maxDateStr, refreshBookingDates }
}
