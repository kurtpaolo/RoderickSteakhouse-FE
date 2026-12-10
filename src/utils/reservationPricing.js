export function reservationPricing(meals, deposit = 1500) {
  const mealCents = Math.round(Number(meals) * 100)
  const depositCents = Math.round(Number(deposit) * 100)
  if (!Number.isFinite(mealCents) || !Number.isFinite(depositCents) || mealCents < 0 || depositCents < 0) throw new RangeError('Invalid reservation amount')
  return { additionalPreorder: mealCents / 100, requiredPayment: (mealCents + depositCents) / 100 }
}
