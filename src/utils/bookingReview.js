export const reviewLabel = booking => ({
  pending_verification: 'Awaiting Verification',
  confirmed: 'Confirmed',
})[booking?.review_status] || ''

export const activityLabel = booking => {
  const requests = booking.requests || []
  const request = requests.find(item => item.status === 'pending') || requests[0]
  if (request && (request.status === 'pending' || request.status === 'approved'
    || !booking.review_status)) {
    return { reschedule: 'Reschedule', refund: 'Refund', cancel: 'Cancellation', appeal: 'Payment appeal' }[request.request_type] || 'Reservation'
  }
  if (booking.payments?.some(payment => payment.status === 'refunded')) return 'Refund'
  return 'Reservation'
}

export const bookingDecision = booking => {
  if (booking.decision_note) return booking.decision_note
  if (booking.requests?.[0]?.status === 'declined') return booking.requests[0].admin_response
  if (booking.review_status) return ''
  if (booking.cancellation_reason === 'rejected') {
    return booking.payments?.find(payment => payment.admin_notes)?.admin_notes || 'Staff rejected this reservation.'
  }
  return { admin_missed: 'The review deadline passed.', voided: 'Staff voided this reservation.',
    customer_request: 'Cancelled at the guest’s request.' }[booking.cancellation_reason] || 'Reservation closed.'
}
