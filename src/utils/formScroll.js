// Smoothly scroll and move keyboard focus to the first invalid field inside a form or modal.
export function scrollToFirstError(container) {
  const root = container || document
  const invalidControl = root.querySelector('[aria-invalid="true"]:not(:disabled)')
  const errorWrapper =
    root.querySelector('[data-error="true"]') ||
    root.querySelector('.border-rose-500') ||
    root.querySelector('[role="alert"]')

  const target = invalidControl || errorWrapper
  if (!target) return

  target.scrollIntoView({ behavior: 'smooth', block: 'center' })

  const focusable = invalidControl
    || (target.matches('input, select, textarea, button')
      ? target
      : target.querySelector('input:not(:disabled), select:not(:disabled), textarea:not(:disabled), button:not(:disabled)'))

  if (focusable && typeof focusable.focus === 'function') {
    try {
      focusable.focus({ preventScroll: true })
    } catch {
      // Ignore focus failures on disabled or hidden controls
    }
  }
}
