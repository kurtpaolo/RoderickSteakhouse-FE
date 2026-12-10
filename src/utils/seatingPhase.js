// Derive live reservation seating phase in Philippine time (Asia/Manila, UTC+08:00)
// so badges and admin action gates stay accurate across time boundaries even when list data is cached.
export function resolveSeatingPhase(booking, nowMs = Date.now()) {
  if (!booking) return 'upcoming'
  if (booking.status === 'cancelled') return 'voided'

  const date = booking.reservation_date
  const rawTime = booking.time_slot
  if (date && rawTime) {
    const normalizedTime = /^\d{2}:\d{2}$/.test(rawTime) ? `${rawTime}:00` : rawTime
    const startMs = new Date(`${date}T${normalizedTime}+08:00`).getTime()
    if (Number.isFinite(startMs)) {
      const durationMinutes = Number(booking.duration_minutes || 120)
      const endMs = startMs + durationMinutes * 60 * 1000
      if (nowMs >= endMs) return 'completed'
      if (nowMs >= startMs) return 'in_progress'
      return 'upcoming'
    }
  }

  return booking.seating_phase || 'upcoming'
}
