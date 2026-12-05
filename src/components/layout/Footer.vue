<script setup>
import { useRouter } from 'vue-router'
import { useAuth } from '../../composables/useAuth'

const router = useRouter()
const { isAuthenticated } = useAuth()
const emit = defineEmits(['open-reserve', 'open-auth'])

const navigateTo = (path) => {
  router.push(path)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}
</script>

<template>
  <footer class="bg-obsidian-950 border-t border-ivory/10 text-ivory">
    <div class="max-w-[1440px] mx-auto px-6 sm:px-10 lg:px-14 pt-10 pb-6">
      <!-- Single Wide Landscape Row -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <!-- Brand & House -->
        <div class="lg:col-span-4 space-y-2.5">
          <div class="flex items-baseline gap-2.5">
            <h3 class="font-bacasime text-2xl tracking-[0.18em] uppercase text-ivory leading-none">
              RODERICK
            </h3>
            <span class="font-italianno text-2xl text-brass-300/85 leading-none">
              Steakhouse
            </span>
          </div>
          <p class="font-alegreya text-sm text-ivory/70 leading-relaxed max-w-md">
            Founded by <strong class="font-medium text-ivory">Roderick Roxas Orfella Jr.</strong> — USDA Prime cuts dry-aged up to 45 days in custom Himalayan salt chambers and broiled over white oak coals.
          </p>
        </div>

        <!-- Navigate -->
        <div class="lg:col-span-2 space-y-2.5">
          <h4 class="font-sans text-[10px] uppercase tracking-[0.28em] text-ivory/45">
            Navigate
          </h4>
          <ul class="grid grid-cols-2 lg:grid-cols-1 gap-y-1.5 gap-x-4 font-sans text-[11px] tracking-[0.18em] uppercase text-ivory/75">
            <li>
              <button type="button" @click="navigateTo('/')" class="hover:text-ivory transition-colors">
                Home
              </button>
            </li>
            <li>
              <button type="button" @click="navigateTo('/about')" class="hover:text-ivory transition-colors">
                About
              </button>
            </li>
            <li>
              <button type="button" @click="navigateTo('/location')" class="hover:text-ivory transition-colors">
                Location
              </button>
            </li>
            <li>
              <button type="button" @click="navigateTo('/menu')" class="hover:text-ivory transition-colors">
                Menu
              </button>
            </li>
          </ul>
        </div>

        <!-- Visit & Hours -->
        <div class="lg:col-span-3 space-y-2">
          <h4 class="font-sans text-[10px] uppercase tracking-[0.28em] text-ivory/45">
            Visit &amp; Hours
          </h4>
          <p class="font-alegreya text-sm text-ivory/80 leading-snug">
            Barangay Zapote, Biñan, Laguna
          </p>
          <p class="font-alegreya text-xs sm:text-[13px] text-ivory/60 leading-snug">
            <span class="text-ivory/80">Lunch (Wed–Sun):</span> 11:30 AM – 2:30 PM<br />
            <span class="text-ivory/80">Dinner (Daily):</span> 5:30 PM – 11:00 PM
          </p>
        </div>

        <!-- Reservations & Sign In -->
        <div class="lg:col-span-3 lg:text-right space-y-3">
          <h4 class="font-sans text-[10px] uppercase tracking-[0.28em] text-ivory/45">
            Reservations
          </h4>
          <p class="font-alegreya text-sm text-ivory/65 leading-snug">
            Reserve online &amp; pre-select dry-aged cuts ahead of your seating.
          </p>
          <div class="flex flex-wrap lg:justify-end gap-2.5 pt-0.5">
            <button
              type="button"
              @click="emit('open-reserve')"
              class="px-5 py-2 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[10px] font-semibold uppercase tracking-[0.22em] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all"
            >
              Reserve a Table
            </button>
            <button
              v-if="!isAuthenticated"
              type="button"
              @click="emit('open-auth')"
              class="px-5 py-2 bg-transparent text-ivory/80 border border-ivory/25 font-sans text-[10px] font-medium uppercase tracking-[0.22em] hover:border-ivory/60 hover:text-ivory active:scale-[0.98] transition-all"
            >
              Sign In
            </button>
          </div>
        </div>
      </div>

      <!-- Compact Bottom Bar -->
      <div class="mt-8 pt-4 border-t border-ivory/10 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-ivory/45">
        <p class="font-sans tracking-wide">© 2026 Roderick Steakhouse. All rights reserved.</p>
        <p class="font-bacasime tracking-wider text-ivory/55">Crafted Over Fire. Aged to Perfection.</p>
      </div>
    </div>
  </footer>
</template>
