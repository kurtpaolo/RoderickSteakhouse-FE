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

    <!-- Editorial Stories: Rooted & Grown, Yes Chef, Expecting Perfection, Fine Dining -->
    <section class="bg-obsidian-950 text-ivory py-20 sm:py-24 md:py-28 px-5 sm:px-10 lg:px-14">
      <div class="max-w-6xl mx-auto space-y-24 sm:space-y-32">
        <!-- 01 · Rooted & Grown (Text Left, Photo Right) -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-14 items-center">
          <div class="md:col-span-5 space-y-5">
            <h2 class="font-italianno text-6xl sm:text-7xl lg:text-[5.25rem] text-ivory leading-[0.84]">
              <span class="block">Rooted &amp;</span>
              <span class="block pl-28 sm:pl-44 lg:pl-52">Grown</span>
            </h2>
            <p class="font-alegreya text-lg sm:text-xl lg:text-[1.28rem] text-ivory/85 leading-[1.68]">
              Every plate carries the work of the farmers who tend our land. By championing local agriculture and seasonal harvests from Laguna and neighboring provinces, we honor their craft, protect agricultural livelihoods, and let honest, farm-fresh ingredients stand beside our finest cuts.
            </p>
          </div>

          <div class="md:col-span-7">
            <div class="aspect-[16/10] overflow-hidden bg-obsidian-900 border border-ivory/10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <img
                src="/rooted-grown.jpg"
                alt="Local farmers and rice terraces supporting Philippine agriculture"
                class="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-700"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        <!-- 02 · Yes, Chef! (Photo Left, Text Right) -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-14 items-center">
          <div class="md:col-span-7 order-2 md:order-1">
            <div class="aspect-[16/10] overflow-hidden bg-obsidian-900 border border-ivory/10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <img
                src="/yes-chef.jpg"
                alt="Roderick Steakhouse kitchen brigade working in unison"
                class="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-700"
                loading="lazy"
              />
            </div>
          </div>

          <div class="md:col-span-5 order-1 md:order-2 space-y-5">
            <h2 class="font-italianno text-6xl sm:text-7xl lg:text-[5.25rem] text-ivory leading-[0.86]">
              Yes, Chef!
            </h2>
            <p class="font-alegreya text-lg sm:text-xl lg:text-[1.28rem] text-ivory/85 leading-[1.68]">
              An unforgettable evening takes more than fire and prime cuts — it takes a brigade moving in quiet unison. From the grillmasters watching the embers to the sommeliers and hosts guiding every course, our team brings discipline, pride, and genuine warmth to every table.
            </p>
          </div>
        </div>

        <!-- 03 · Expecting Perfection (Text Left, Monochrome Portrait Right) -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-14 items-center">
          <div class="md:col-span-6 space-y-5">
            <h2 class="font-italianno text-6xl sm:text-7xl lg:text-[5.25rem] text-ivory leading-[0.86]">
              Expecting Perfection
            </h2>
            <p class="font-alegreya text-lg sm:text-xl lg:text-[1.28rem] text-ivory/85 leading-[1.68] max-w-xl">
              Perfection is never an accident — it is a daily standard we hold ourselves to before a single plate leaves the pass. From exact aging temperatures and oak-fire timing to the final garnish poured tableside, Roderick Steakhouse strives not just to meet your expectations, but to quietly surpass them with every course.
            </p>
          </div>

          <div class="md:col-span-6">
            <div class="max-w-md md:ml-auto aspect-[4/4.8] overflow-hidden bg-obsidian-900 border border-ivory/10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <img
                src="/expecting-perfection.jpg"
                alt="Chef finishing a dish tableside with exactness"
                class="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-700"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        <!-- 04 · Fine Dining Steakhouse (Photo Left, Stacked Script Title Right) -->
        <div class="grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-14 items-center">
          <div class="md:col-span-7 order-2 md:order-1">
            <div class="aspect-[4/3] overflow-hidden bg-obsidian-900 border border-ivory/10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <img
                src="/fine-dining.jpg"
                alt="Sliced steak plated in jus on ceramic dish"
                class="w-full h-full object-cover object-center hover:scale-[1.02] transition-transform duration-700"
                loading="lazy"
              />
            </div>
          </div>

          <div class="md:col-span-5 order-1 md:order-2 flex justify-center">
            <h2 class="font-italianno text-6xl sm:text-7xl lg:text-[5.5rem] text-ivory leading-[1.02] text-center">
              <span class="block">Fine Dining</span>
              <span class="block">Steakhouse</span>
            </h2>
          </div>
        </div>
      </div>
    </section>

    <!-- Held to the Highest Standard (Condensed Summary) -->
    <section class="pt-4 pb-10 sm:pb-14 px-5 sm:px-10 lg:px-14 bg-obsidian-950">
      <div class="max-w-4xl mx-auto text-center space-y-5">
        <h2 class="font-italianno text-5xl sm:text-6xl lg:text-[4.5rem] text-ivory leading-[1.05]">
          Held to the Highest Standard
        </h2>
        <p class="font-alegreya text-lg sm:text-xl lg:text-[1.28rem] text-ivory/85 leading-[1.72]">
          At Roderick Steakhouse, every cut follows a quiet discipline from vault to table: aged for 28 to 45 days inside our pink Himalayan salt chambers to concentrate deep, buttery umami, seared at 1,800°F over seasoned white oak and finished on heated ceramic plates with bubbling clarified European butter, and paired alongside our sommelier’s selection of over 250 vintages from Bordeaux, Napa Valley, Tuscany, and Rioja—turning time, fire, and cellar craft into a single unforgettable dining experience.
        </p>
      </div>
    </section>

    <!-- Staggered Split-Horizon Gallery (sub-section1..4 + Bon Appetite) -->
    <section class="relative bg-white text-[#141414] pb-16 sm:pb-24 px-5 sm:px-10 lg:px-14">
      <!-- Top Dark Horizon Band Behind Upper Staggered Cards -->
      <div
        aria-hidden="true"
        class="absolute top-0 left-0 right-0 h-[165px] sm:h-[230px] md:h-[280px] bg-obsidian-950"
      ></div>

      <div class="relative z-10 max-w-[1440px] mx-auto">
        <div class="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-5 lg:gap-6 items-start">
          <!-- sub-section1: Step 3 Height -->
          <div class="mt-10 sm:mt-16 md:mt-[145px] aspect-[9/14] overflow-hidden bg-obsidian-900 shadow-[0_20px_50px_rgba(0,0,0,0.18)]">
            <img
              src="/sub-section1.jpg"
              alt="Chef plating courses under kitchen pass lamps"
              class="w-full h-full object-cover object-center hover:scale-[1.03] transition-transform duration-700"
              loading="lazy"
            />
          </div>

          <!-- sub-section2: Highest Card -->
          <div class="mt-0 aspect-[9/14] overflow-hidden bg-obsidian-900 shadow-[0_20px_50px_rgba(0,0,0,0.18)]">
            <img
              src="/sub-section2.jpg"
              alt="Bartender expressing citrus peel over cocktail"
              class="w-full h-full object-cover object-center hover:scale-[1.03] transition-transform duration-700"
              loading="lazy"
            />
          </div>

          <!-- sub-section3: Lowest Card -->
          <div class="mt-12 sm:mt-20 md:mt-[205px] aspect-[9/14] overflow-hidden bg-obsidian-900 shadow-[0_20px_50px_rgba(0,0,0,0.18)]">
            <img
              src="/sub-section3.jpg"
              alt="Artisanal dessert plated with caramelized citrus"
              class="w-full h-full object-cover object-center hover:scale-[1.03] transition-transform duration-700"
              loading="lazy"
            />
          </div>

          <!-- sub-section4: Second Highest Card + Bon Appetite Below -->
          <div class="mt-4 sm:mt-8 md:mt-[80px] flex flex-col">
            <div class="aspect-[9/14] overflow-hidden bg-obsidian-900 shadow-[0_20px_50px_rgba(0,0,0,0.18)]">
              <img
                src="/sub-section4.jpg"
                alt="Chef searing over open flame"
                class="w-full h-full object-cover object-center hover:scale-[1.03] transition-transform duration-700"
                loading="lazy"
              />
            </div>

            <p class="mt-8 sm:mt-12 font-italianno text-5xl sm:text-6xl lg:text-[4.75rem] text-[#B87D3B] leading-none text-right self-end whitespace-nowrap">
              Bon Appetite
            </p>
          </div>
        </div>
      </div>
    </section>

    <!-- Bottom Call to Action -->
    <section class="py-16 sm:py-20 px-5 sm:px-10 text-center bg-obsidian-950">
      <div class="max-w-3xl mx-auto space-y-4">
        <h2 class="font-cinzel text-3xl sm:text-4xl text-white tracking-wider leading-tight">
          Experience Roderick
        </h2>
        <p class="font-alegreya text-base sm:text-lg text-white/90">
          Join us for an evening of unmatched culinary indulgence in our private dining rooms or main hall.
        </p>
        <div class="flex flex-col sm:flex-row items-center justify-center gap-4 sm:gap-6 pt-5">
          <button
            type="button"
            @click="emit('open-reserve')"
            class="w-full sm:w-auto min-w-[175px] px-8 py-2.5 bg-white text-[#141414] border border-white font-alegreya text-base hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all"
          >
            Reserve a Table
          </button>
          <button
            type="button"
            @click="goToMenu"
            class="w-full sm:w-auto min-w-[175px] px-8 py-2.5 bg-transparent text-white border border-white/85 font-alegreya text-base hover:border-brass-300 hover:text-brass-300 active:scale-[0.98] transition-all"
          >
            Explore Menu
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
