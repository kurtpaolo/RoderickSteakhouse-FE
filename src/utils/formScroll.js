// Smoothly scroll and focus the first invalid field or alert inside a form/modal container
export function scrollToFirstError(container) {
  const root = container || document
  const target =
    root.querySelector('[data-error="true"]') ||
    root.querySelector('.border-rose-500') ||
    root.querySelector('[role="alert"]')

  if (!target) return

  target.scrollIntoView({ behavior: 'smooth', block: 'center' })

  const focusable = target.matches('input, select, textarea, button')
    ? target
    : target.querySelector('input, select, textarea, button')

  if (focusable && typeof focusable.focus === 'function') {
    try {
      focusable.focus({ preventScroll: true })
    } catch {
      // Ignore focus failures on disabled or hidden controls
    }
  }
}
