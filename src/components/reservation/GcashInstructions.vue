<script setup>
const qrUrl = import.meta.env.VITE_GCASH_QR_URL || '/gcash-qr.jpg'
</script>
<template>
  <section aria-label="GCash payment instructions" class="p-4 border border-ivory/20 space-y-3 text-sm text-ivory/70">
    <h3 class="font-semibold text-ivory">GCash QR code</h3>
    <a :href="qrUrl" target="_blank" rel="noopener noreferrer" class="block" aria-label="Open full-size GCash QR code">
      <img :src="qrUrl" alt="Restaurant GCash payment QR code" class="w-80 max-w-full mx-auto bg-white p-3" />
    </a>
    <p>Open the full-size QR code to scan it or save it for GCash. Confirm the recipient details in GCash before transferring.</p>
    <p>The table charge and food preorder are separate charges. Keep the GCash transfer reference and payment proof.</p>
  </section>
</template>
