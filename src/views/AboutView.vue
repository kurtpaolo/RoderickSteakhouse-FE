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
    <!-- Editorial Headline Hero -->
    <section class="relative bg-[#F9F7F2] text-[#141414] overflow-hidden">
      <div class="relative max-w-[1340px] mx-auto px-5 sm:px-10 lg:px-14 pt-6 sm:pt-8 min-h-[600px] sm:min-h-[730px] lg:min-h-[810px]">
        <!-- Top Bar: Plus Anchor (Left) · Signature (Dead Center) · Reserve Link (Right) -->
        <header class="relative z-40 grid grid-cols-[1fr_auto_1fr] items-center">
          <div class="justify-self-start flex items-center gap-2.5 select-none">
            <span class="font-sans text-base font-light text-[#141414]/60 leading-none" aria-hidden="true">+</span>
            <span class="hidden sm:inline font-sans text-[9px] tracking-[0.28em] uppercase text-[#141414]/40">
              House Profile
            </span>
          </div>

          <p class="justify-self-center font-italianno text-2xl sm:text-3xl md:text-[2.25rem] text-[#141414] leading-none whitespace-nowrap">
            Roderick Orfella Jr.
          </p>

          <button
            type="button"
            @click="emit('open-reserve')"
            class="justify-self-end font-sans text-[10px] sm:text-[11px] font-medium tracking-[0.26em] uppercase text-[#141414]/80 hover:text-[#FF0000] border-b border-[#141414]/25 hover:border-[#FF0000] pb-0.5 transition-colors"
          >
            Reserve
          </button>
        </header>

        <!-- Upper-Right Thin Architectural L-Shape Line -->
        <div
          aria-hidden="true"
          class="hidden sm:block pointer-events-none absolute top-16 sm:top-[4.5rem] right-5 sm:right-10 lg:right-14 w-28 md:w-40 lg:w-48 h-20 md:h-28 border-t border-r border-[#141414]/25 z-20"
        ></div>

        <!-- Bottom-Left Thin Architectural L-Shape Line + Minimal Corner Caption -->
        <div
          aria-hidden="true"
          class="hidden sm:flex flex-col justify-end pointer-events-none absolute bottom-6 md:bottom-8 left-5 sm:left-10 lg:left-14 w-36 md:w-48 lg:w-56 h-20 md:h-28 border-l border-b border-[#141414]/25 pl-3.5 pb-3 z-20"
        >
          <span class="font-sans text-[9px] tracking-[0.28em] uppercase text-[#141414]/45 leading-relaxed">
            Roderick Steakhouse
          </span>
          <span class="font-alegreya italic text-xs text-[#141414]/60 leading-none mt-0.5">
            Biñan, Laguna
          </span>
        </div>

        <!-- Upper Split: THE FLAME (Left, Foreground) + Crest & Editorial Copy (Right) -->
        <div class="relative z-30 mt-8 sm:mt-10 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
          <!-- Top-Left Display: Kicker + THE / FLAME -->
          <div class="sm:-ml-4 lg:-ml-8 select-none">
            <div class="flex items-center gap-2.5 mb-2 sm:mb-3">
              <span class="w-5 h-[1px] bg-[#FF0000]/70"></span>
              <span class="font-sans text-[9px] tracking-[0.32em] uppercase text-[#141414]/50">
                01 · Culinary Ethos
              </span>
            </div>

            <div class="inline-flex flex-col items-end w-fit">
              <h1 class="sr-only">The Flame Always Leaves An Impression</h1>
              <span class="sm:translate-x-5 lg:translate-x-10 font-bacasime font-normal uppercase text-[#FF0000] leading-[0.76] tracking-[-0.04em] text-[clamp(3.8rem,12vw,11.75rem)]">
                THE
              </span>
              <span class="font-bacasime font-normal uppercase text-[#FF0000] leading-[0.76] tracking-[-0.04em] text-[clamp(3.8rem,12vw,11.75rem)]">
                FLAME
              </span>
            </div>
          </div>

          <!-- Top-Right Editorial Crest + Framed Copy Inside Upper-Right L-Bracket -->
          <div class="relative z-30 flex flex-col items-end sm:items-start max-w-[260px] sm:max-w-[290px] lg:max-w-[325px] self-end sm:self-auto text-right sm:text-left sm:pt-5 sm:pr-5">
            <!-- Minimalist Crest Sketch -->
            <svg
              class="w-14 h-10 text-[#141414]/25 mb-3 hidden sm:block"
              viewBox="0 0 80 52"
              fill="none"
              aria-hidden="true"
            >
              <path d="M40 6C44 13 44 20 40 26C36 20 36 13 40 6Z" stroke="currentColor" stroke-width="1.2" />
              <path d="M22 40L58 14M58 40L22 14" stroke="currentColor" stroke-width="1.15" stroke-linecap="round" />
              <path d="M16 44H64" stroke="currentColor" stroke-width="1" stroke-linecap="round" />
              <circle cx="40" cy="36" r="2.2" stroke="currentColor" stroke-width="1.1" />
            </svg>

            <p class="font-alegreya text-[12.5px] sm:text-[13.5px] md:text-[15px] leading-[1.58] text-[#1D1B18] sm:border-l sm:border-[#FF0000]/35 sm:pl-4">
              Every sear begins long before the embers glow — shaped by the hand of the chef and quiet weeks in salt and stone. We invite you to taste <span class="italic text-[#141414]">dry-aged beef</span> not as routine dining, but as craft sculpted by time, heat, and restraint.
            </p>
          </div>
        </div>

        <!-- Layer 1 (z-10): Solid Bright Red ALWAYS Behind Portrait -->
        <div class="pointer-events-none select-none absolute bottom-4 sm:bottom-6 md:bottom-8 right-5 sm:right-10 lg:right-14 z-10 flex flex-col items-end">
          <span class="font-bacasime font-normal uppercase text-[#FF0000] leading-[0.75] tracking-[-0.04em] text-[clamp(3.1rem,10.6vw,10.25rem)]">
            ALWAYS
          </span>
          <span
            aria-hidden="true"
            class="opacity-0 self-center font-italianno leading-none text-[clamp(2.2rem,5.4vw,5.25rem)] -mt-[0.06em] -mb-[0.28em]"
          >
            An Impression
          </span>
          <span
            aria-hidden="true"
            class="opacity-0 font-bacasime font-normal uppercase leading-[0.75] tracking-[-0.04em] text-[clamp(3.1rem,10.6vw,10.25rem)]"
          >
            LEAVES
          </span>
        </div>

        <!-- Layer 2 (z-20): Center Bottom Transparent Portrait -->
        <img
          src="/roderick_transparent.png"
          alt="Roderick Roxas Orfella Jr."
          class="pointer-events-none select-none absolute bottom-0 left-1/2 -translate-x-1/2 z-20 w-[350px] sm:w-[560px] md:w-[680px] lg:w-[780px] h-auto"
        />

        <!-- Layer 3a (z-30): Masked ALWAYS (Only Pixels Overlapping Roderick Are Translucent White) -->
        <div
          aria-hidden="true"
          class="roderick-mask-overlay pointer-events-none select-none absolute inset-0 z-30"
        >
          <div class="absolute bottom-4 sm:bottom-6 md:bottom-8 right-5 sm:right-10 lg:right-14 flex flex-col items-end">
            <span class="font-bacasime font-normal uppercase text-white opacity-60 leading-[0.75] tracking-[-0.04em] text-[clamp(3.1rem,10.6vw,10.25rem)]">
              ALWAYS
            </span>
            <span class="opacity-0 self-center font-italianno leading-none text-[clamp(2.2rem,5.4vw,5.25rem)] -mt-[0.06em] -mb-[0.28em]">
              An Impression
            </span>
            <span class="opacity-0 font-bacasime font-normal uppercase leading-[0.75] tracking-[-0.04em] text-[clamp(3.1rem,10.6vw,10.25rem)]">
              LEAVES
            </span>
          </div>
        </div>

        <!-- Layer 3b (z-30): Foreground LEAVES + An Impression Centered Between ALWAYS and LEAVES -->
        <div class="pointer-events-none select-none absolute bottom-4 sm:bottom-6 md:bottom-8 right-5 sm:right-10 lg:right-14 z-30 flex flex-col items-end">
          <span
            aria-hidden="true"
            class="opacity-0 font-bacasime font-normal uppercase leading-[0.75] tracking-[-0.04em] text-[clamp(3.1rem,10.6vw,10.25rem)]"
          >
            ALWAYS
          </span>

          <div class="relative z-40 self-end flex items-center gap-3 -mt-[0.06em] -mb-[0.28em] pr-[0.45em]">
            <span class="hidden sm:block w-7 h-[1px] bg-[#FF0000]/55"></span>
            <span class="impression-stroke font-italianno text-[#FF0000] leading-none text-[clamp(2.2rem,5.4vw,5.25rem)]">
              An Impression
            </span>
            <span class="hidden sm:block w-7 h-[1px] bg-[#FF0000]/55"></span>
          </div>

          <span class="font-bacasime font-normal uppercase text-[#FF0000] leading-[0.75] tracking-[-0.04em] text-[clamp(3.1rem,10.6vw,10.25rem)]">
            LEAVES
          </span>
        </div>
      </div>
    </section>

    <section class="pt-16 pb-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto">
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

<style scoped>
.impression-stroke {
  -webkit-text-stroke: 2.5px #ffffff;
  paint-order: stroke fill;
}

.roderick-mask-overlay {
  -webkit-mask-image: url('/roderick_transparent.png');
  mask-image: url('/roderick_transparent.png');
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  -webkit-mask-position: center bottom;
  mask-position: center bottom;
  -webkit-mask-size: 350px auto;
  mask-size: 350px auto;
}

@media (min-width: 640px) {
  .roderick-mask-overlay {
    -webkit-mask-size: 560px auto;
    mask-size: 560px auto;
  }
}

@media (min-width: 768px) {
  .roderick-mask-overlay {
    -webkit-mask-size: 680px auto;
    mask-size: 680px auto;
  }
}

@media (min-width: 1024px) {
  .roderick-mask-overlay {
    -webkit-mask-size: 780px auto;
    mask-size: 780px auto;
  }
}
</style>
