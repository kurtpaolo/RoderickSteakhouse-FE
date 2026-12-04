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
  <footer class="bg-obsidian-950 border-t border-brass-400/20 pt-16 pb-12 text-ivory">
    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid grid-cols-1 md:grid-cols-4 gap-10">
      
      <!-- Col 1: Brand & Founder -->
      <div class="space-y-3">
        <div class="flex items-center gap-2">
          <div class="w-6 h-6 rounded border border-brass-400/60 flex items-center justify-center text-brass-400">
            <span class="font-cinzel text-xs font-bold">R</span>
          </div>
          <h3 class="font-cinzel text-lg font-bold tracking-[0.2em] text-ivory">
            RODERICK
          </h3>
        </div>
        <p class="text-[10px] uppercase tracking-[0.25em] text-brass-400 font-sans">
          Steakhouse & Cellar Reserve
        </p>
        <p class="text-xs text-ivory-muted leading-relaxed font-serif pt-1">
          Founded by <strong>Roderick Roxas Orfella</strong>. USDA Prime cuts aged up to 45 days in custom Himalayan salt chambers and broiled at 1,800°F over white oak coals.
        </p>
      </div>

      <!-- Col 2: Navigation Links -->
      <div class="space-y-3 text-xs">
        <h4 class="font-cinzel text-sm font-semibold tracking-wider text-ivory uppercase">
          Navigation
        </h4>
        <ul class="space-y-2 text-ivory-muted font-cinzel tracking-wider text-[11px]">
          <li>
            <button @click="navigateTo('/')" class="hover:text-brass-300 transition-colors uppercase">
              HOME
            </button>
          </li>
          <li>
            <button @click="navigateTo('/about')" class="hover:text-brass-300 transition-colors uppercase">
              ABOUT
            </button>
          </li>
          <li>
            <button @click="navigateTo('/location')" class="hover:text-brass-300 transition-colors uppercase">
              LOCATION
            </button>
          </li>
          <li>
            <button @click="navigateTo('/menu')" class="hover:text-brass-300 transition-colors uppercase">
              MENU
            </button>
          </li>
        </ul>
      </div>

      <!-- Col 3: Dining Hours & Address -->
      <div class="space-y-3 text-xs text-ivory-muted">
        <h4 class="font-cinzel text-sm font-semibold tracking-wider text-ivory uppercase">
          Location & Service
        </h4>
        <p class="leading-relaxed font-serif">
          45 Grand Reserve Boulevard<br/>
          Bonifacio Global City, Taguig
        </p>
        <div class="space-y-1.5 pt-1 font-serif">
          <p class="font-sans text-[11px] font-semibold text-brass-400 uppercase tracking-wider">
            Lunch (Wed–Sun) &amp; Dinner (Daily)
          </p>
          <p>11:30 AM – 2:30 PM • 5:30 PM – 11:00 PM</p>
        </div>
      </div>

      <!-- Col 4: Patron Concierge -->
      <div class="space-y-3 text-xs text-ivory-muted">
        <h4 class="font-cinzel text-sm font-semibold tracking-wider text-ivory uppercase">
          Reservations
        </h4>
        <p class="leading-relaxed font-serif">
          Reserve your table online and pre-select dry-aged cuts ahead of your seating.
        </p>
        <div class="pt-2 flex flex-wrap gap-2">
          <button
            @click="emit('open-reserve')"
            class="px-3 py-1.5 border border-brass-400/40 text-brass-400 hover:bg-brass-400/10 text-[10px] uppercase font-cinzel font-semibold tracking-wider transition-colors"
          >
            Book a Table
          </button>
          <button
            v-if="!isAuthenticated"
            @click="emit('open-auth')"
            class="px-3 py-1.5 border border-ivory/20 text-ivory/80 hover:border-brass-400/40 hover:text-brass-300 text-[10px] uppercase font-cinzel font-semibold tracking-wider transition-colors"
          >
            Patron Sign In
          </button>
        </div>
      </div>

    </div>

    <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-12 pt-6 border-t border-brass-400/10 flex flex-col sm:flex-row items-center justify-between text-xs text-ivory-muted/60">
      <p>© 2026 Roderick Steak House. All rights reserved.</p>
      <p class="mt-2 sm:mt-0 font-serif">Prime Dry-Aged Beef &amp; Cellar Reserve</p>
    </div>
  </footer>
</template>
