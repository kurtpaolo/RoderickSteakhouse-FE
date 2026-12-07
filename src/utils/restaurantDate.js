export function restaurantDate(offsetDays = 0, at = new Date()) {
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(at)
  const part = name => parts.find(p => p.type === name).value
  const date = new Date(Date.UTC(Number(part('year')), Number(part('month')) - 1, Number(part('day')) + offsetDays))
  return date.toISOString().slice(0, 10)
}
