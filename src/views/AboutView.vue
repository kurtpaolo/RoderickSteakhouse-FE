<script setup>
// Dedicated About page view

import { useRouter } from 'vue-router'

const router = useRouter()
const emit = defineEmits(['open-reserve'])

const goToMenu = () => {
  router.push('/menu')
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory">
    <section class="pt-6 pb-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
      <div class="mb-8 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brass-400/15">
        <h1 class="font-cinzel text-base sm:text-lg tracking-[0.18em] text-ivory uppercase">
          About Roderick
        </h1>
        <span class="text-[11px] font-mono text-ivory-muted">
          The man behind it all, the goat.
        </span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-12 gap-12 items-center">
        <!-- Founder Portrait -->
        <div class="md:col-span-5 flex justify-center">
          <div class="p-2 bg-espresso border border-brass-400/40 shadow-2xl max-w-sm w-full">
            <div class="overflow-hidden border border-brass-400/20 bg-obsidian-950">
              <img 
                src="/rod.webp" 
                alt="Roderick Roxas Orfella Jr." 
                class="w-full h-auto object-cover object-top filter brightness-95 contrast-105"
                loading="lazy"
              />
            </div>
            <div class="pt-4 pb-2 text-center">
              <h3 class="font-cinzel text-sm font-bold tracking-widest text-ivory uppercase">
                Roderick Roxas Orfella Jr.
              </h3>
              <p class="text-[10px] uppercase tracking-widest text-brass-400 font-sans mt-0.5">
                Founder
              </p>
            </div>
          </div>
        </div>

        <!-- Founder Narrative -->
        <div class="md:col-span-7 space-y-6">
          <div class="inline-block px-3 py-1 border border-brass-400/30 text-brass-400 text-[10px] uppercase tracking-[0.25em]">
            The Goat's Vision
          </div>

          <h2 class="font-cinzel text-2xl sm:text-3xl font-bold tracking-wider text-ivory uppercase leading-tight">
            Peace, Love, & Plants
          </h2>

          <p class="text-sm sm:text-base text-ivory-muted font-serif leading-relaxed">
            Founded by <strong>Roderick Roxas Orfella Jr.</strong>, the greatest basketball, baseball, football, tennis, pickleball, table tennis, volleyball, pool, swimmer, surfer, and gay of all time.
          </p>

          <p class="text-sm sm:text-base text-ivory-muted font-serif leading-relaxed">
            I just wanted to make a good steak, I don't actually know how I got here. Follow my steps? Sure bro, I can't guide you though. Even I don't know what the fuck I did.
          </p>

          <!-- Quote Box -->
          <div class="p-5 bg-espresso/60 border-l-2 border-brass-400 italic text-ivory/90 font-serif text-sm sm:text-base leading-relaxed">
            "Once you go black, you never go back."
            <span class="block not-italic text-xs text-brass-400 font-sans tracking-widest mt-2 uppercase">
              — Roderick Roxas Orfella Jr.
            </span>
          </div>
        </div>
      </div>
    </section>

    <!-- Pillars of Excellence (Himalayan Aging, Sourcing, Cellar) -->
    <section class="py-16 px-4 sm:px-6 lg:px-8 bg-espresso-950 border-y border-brass-400/15">
      <div class="max-w-6xl mx-auto">
        <div class="text-center mb-14">
          <span class="text-xs uppercase tracking-[0.3em] text-brass-400 font-sans">
            The Three Tenets
          </span>
          <h2 class="font-cinzel text-2xl sm:text-4xl font-bold tracking-wider text-ivory uppercase mt-2">
            The Roderick Standard
          </h2>
          <div class="w-16 h-[1px] bg-brass-400 mx-auto mt-4"></div>
        </div>

        <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
          <!-- Pillar 1 -->
          <div class="p-8 bg-obsidian-950 border border-brass-400/20 hover:border-brass-400/50 transition-colors">
            <div class="w-10 h-10 border border-brass-400/40 rounded flex items-center justify-center text-brass-400 font-cinzel text-lg mb-5">
              01
            </div>
            <h3 class="font-cinzel text-lg font-bold tracking-wider text-ivory uppercase mb-3">
              Himalayan Salt Dry-Aging
            </h3>
            <p class="text-xs sm:text-sm text-ivory-muted font-serif leading-relaxed">
              Our on-site aging vaults are lined with translucent pink Himalayan salt blocks. Over 28 to 45 days, natural enzymes break down tough fibers while moisture evaporates, concentrating rich, buttery umami and producing an incomparable roasted nutty flavor.
            </p>
          </div>

          <!-- Pillar 2 -->
          <div class="p-8 bg-obsidian-950 border border-brass-400/20 hover:border-brass-400/50 transition-colors">
            <div class="w-10 h-10 border border-brass-400/40 rounded flex items-center justify-center text-brass-400 font-cinzel text-lg mb-5">
              02
            </div>
            <h3 class="font-cinzel text-lg font-bold tracking-wider text-ivory uppercase mb-3">
              1,800°F White Oak Broiling
            </h3>
            <p class="text-xs sm:text-sm text-ivory-muted font-serif leading-relaxed">
              To instantly seal in the rich juices, cuts enter our specialized high-heat broilers fueled by seasoned white oak. Plated on heated ceramic dishes with bubbling clarified European butter, each steak arrives at your table sizzling and aromatic.
            </p>
          </div>

          <!-- Pillar 3 -->
          <div class="p-8 bg-obsidian-950 border border-brass-400/20 hover:border-brass-400/50 transition-colors">
            <div class="w-10 h-10 border border-brass-400/40 rounded flex items-center justify-center text-brass-400 font-cinzel text-lg mb-5">
              03
            </div>
            <h3 class="font-cinzel text-lg font-bold tracking-wider text-ivory uppercase mb-3">
              Curated Grand Cellar
            </h3>
            <p class="text-xs sm:text-sm text-ivory-muted font-serif leading-relaxed">
              Our underground wine vault houses over 250 vintage selections from Bordeaux, Napa Valley, Tuscany, and Rioja. Our certified sommelier works closely with our grillmasters to ensure every pour perfectly complements your chosen cut.
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Bottom Call to Action -->
    <section class="py-20 px-4 text-center">
      <div class="max-w-2xl mx-auto space-y-6">
        <h2 class="font-cinzel text-2xl sm:text-3xl font-bold tracking-widest text-ivory uppercase">
          Experience Roderick
        </h2>
        <p class="text-xs sm:text-sm text-ivory-muted font-serif">
          Join us for an evening of unmatched culinary indulgence in our private dining rooms or main hall.
        </p>
        <div class="flex flex-col sm:flex-row items-center justify-center gap-4 pt-2">
          <button
            @click="emit('open-reserve')"
            class="w-full sm:w-auto px-8 py-3.5 bg-brass-400 text-obsidian-950 font-cinzel text-xs font-bold tracking-[0.25em] uppercase hover:bg-brass-300 transition-all shadow-lg"
          >
            RESERVE A TABLE
          </button>
          <button
            @click="goToMenu"
            class="w-full sm:w-auto px-8 py-3.5 border border-ivory/30 text-ivory font-cinzel text-xs font-bold tracking-[0.25em] uppercase hover:border-brass-400 hover:text-brass-400 transition-all"
          >
            EXPLORE THE MENU
          </button>
        </div>
      </div>
    </section>
  </div>
</template>
