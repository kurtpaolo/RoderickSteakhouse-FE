// Keep keyboard focus in the topmost modal and restore it when the modal closes.
export function installDialogFocus() {
  const previous = new Map()
  let originalOverflow = ''
  const dialogs = () => [...document.querySelectorAll('[role="dialog"][aria-modal="true"]')].filter(el => el.getClientRects().length)
  const focusable = root => [...root.querySelectorAll('button:not([disabled]), input:not([disabled]), textarea:not([disabled]), select:not([disabled]), a[href], [tabindex="0"]')].filter(el => el.getClientRects().length)
  const observer = new MutationObserver(() => {
    const open = dialogs()
    for (const [dialog, trigger] of previous) {
      if (!open.includes(dialog)) { previous.delete(dialog); if (trigger?.isConnected) trigger.focus() }
    }
    for (const dialog of open) {
      if (!previous.has(dialog)) {
        if (!previous.size) { originalOverflow = document.body.style.overflow; document.body.style.overflow = 'hidden' }
        previous.set(dialog, document.activeElement)
        dialog.tabIndex = -1
        ;(focusable(dialog)[0] || dialog).focus()
      }
    }
    if (!open.length) document.body.style.overflow = originalOverflow
  })
  const onKey = event => {
    const top = dialogs().at(-1)
    if (!top) return
    if (event.key === 'Escape') { top.querySelector('button[aria-label="Close"]:not([disabled])')?.click(); return }
    if (event.key !== 'Tab') return
    const items = focusable(top)
    if (!items.length) { event.preventDefault(); top.focus(); return }
    const first = items[0]; const last = items.at(-1)
    if (!top.contains(document.activeElement) || (event.shiftKey && document.activeElement === first)) { event.preventDefault(); (event.shiftKey ? last : first).focus() }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
  }
  observer.observe(document.body, { childList: true, subtree: true })
  document.addEventListener('keydown', onKey, true)
  return () => { observer.disconnect(); document.removeEventListener('keydown', onKey, true); document.body.style.overflow = originalOverflow }
}
