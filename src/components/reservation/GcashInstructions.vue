<script setup>
const qrUrl = import.meta.env.VITE_GCASH_QR_URL || '/gcash-qr.jpg'
</script>
<template>
  <section aria-label="GCash payment instructions" class="p-4 border border-ivory/20 space-y-3 text-sm text-ivory/70">
    <h3 class="font-semibold text-ivory">GCash QR code</h3>
    <a :href="qrUrl" target="_blank" rel="noopener noreferrer" class="block w-fit" aria-label="Open full-size GCash QR code">
      <img :src="qrUrl" alt="Restaurant GCash payment QR code" class="h-40 max-w-full object-contain bg-white p-1" />
    </a>
    <p>Open the full-size QR code to scan it or save it for GCash. Confirm the recipient details in GCash before transferring.</p>
    <p>Accepted bookings are non-refundable and cannot be rescheduled. Paid bookings missed by the admin are eligible for a full refund or reschedule after verification.</p>
    <p>The table charge and food preorder are separate charges. After paying, upload the GCash transaction receipt showing the amount and reference number.</p>
  </section>
</template>
