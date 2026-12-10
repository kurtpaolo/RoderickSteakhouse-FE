<script setup>
// Home page view (Hero + Founder overview)

import { useRouter } from 'vue-router'

const router = useRouter()
const emit = defineEmits(['open-reserve'])

const goToMenu = () => {
  router.push('/menu')
}

const goToAbout = () => {
  router.push('/about')
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory">
    <!-- Hero section -->
    <section class="relative min-h-[calc(100svh-4rem)] sm:min-h-[calc(100svh-5rem)] flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 pt-12 pb-20 sm:py-16 overflow-hidden bg-obsidian-950">
      <!-- Background Image: semi-background -->
      <div
        class="absolute inset-0 bg-cover bg-center scale-[1.01]"
        style="background-image: url('/semi-background.png');"
      ></div>

      <!-- Subtle Editorial Vignette for Typography Contrast -->
      <div class="absolute inset-0 bg-gradient-to-b from-obsidian-950/35 via-obsidian-950/15 to-obsidian-950/75"></div>
      <div class="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(11,11,12,0.18)_0%,rgba(7,7,8,0.5)_100%)] pointer-events-none"></div>

      <!-- Centerpiece Lockup -->
      <div class="relative z-10 w-full mx-auto flex flex-col items-center">
        <!-- RODE — Roderick Steakhouse — RICK Row -->
        <div class="hero-enter-lead w-full grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-1.5 sm:gap-5 md:gap-7 select-none">
          <span
            class="justify-self-end font-hegarty font-normal uppercase text-white opacity-[0.55] leading-none tracking-[0.015em] text-[clamp(1.25rem,6.8vw,3.5rem)] sm:text-[clamp(3.6rem,10.8vw,13.5rem)]"
          >
            RODE
          </span>

          <h1
            class="justify-self-center font-italianno font-normal text-white/95 leading-none whitespace-nowrap text-center translate-y-[0.14em] drop-shadow-[0_2px_10px_rgba(0,0,0,0.65)] text-[clamp(1.15rem,4.2vw,3.85rem)]"
          >
            Roderick Steakhouse
          </h1>

          <span
            class="justify-self-start font-hegarty font-normal uppercase text-white opacity-[0.55] leading-none tracking-[0.045em] text-[clamp(1.25rem,6.8vw,3.5rem)] sm:text-[clamp(3.6rem,10.8vw,13.5rem)]"
          >
            RICK
          </span>
        </div>

        <!-- Tagline: Bacasime Antique -->
        <p class="hero-enter-support mt-6 sm:mt-8 text-center font-bacasime text-white/95 leading-[1.2] tracking-[0.02em] drop-shadow-[0_2px_12px_rgba(0,0,0,0.75)] text-[clamp(1.2rem,2.3vw,2.05rem)]">
          Crafted Over Fire.<br />
          Aged to Perfection.
        </p>

        <!-- Action Buttons: Reserve & Menu -->
        <div class="hero-enter-actions mt-8 sm:mt-11 flex flex-col sm:flex-row items-center justify-center gap-3.5 sm:gap-5 w-full max-w-xs sm:max-w-none sm:w-auto">
          <button
            type="button"
            @click="emit('open-reserve')"
            class="lux-btn w-full sm:w-auto min-w-[190px] px-8 py-3 bg-ivory/90 text-obsidian-950 border border-ivory/90 font-sans text-[11px] sm:text-xs font-semibold tracking-[0.24em] uppercase hover:bg-brass-300 hover:border-brass-300 shadow-[0_8px_24px_rgba(0,0,0,0.45)] backdrop-blur-sm"
          >
            Reserve a Table
          </button>

          <button
            type="button"
            @click="goToMenu"
            class="lux-btn w-full sm:w-auto min-w-[190px] px-8 py-3 bg-obsidian-950/55 text-ivory border border-ivory/55 font-sans text-[11px] sm:text-xs font-medium tracking-[0.24em] uppercase hover:bg-obsidian-950/80 hover:border-ivory shadow-[0_8px_24px_rgba(0,0,0,0.35)] backdrop-blur-sm"
          >
            Explore Menu
          </button>
        </div>
      </div>

      <!-- Subtle Bottom Scroll Hint -->
      <div class="hero-enter-cue absolute bottom-5 left-1/2 -translate-x-1/2 flex flex-col items-center opacity-50 hover:opacity-90 transition-opacity cursor-pointer" @click="goToAbout">
        <span class="text-[9px] uppercase tracking-[0.25em] text-ivory mb-1 font-sans">The Story</span>
        <div class="w-[1px] h-5 bg-gradient-to-b from-ivory/80 to-transparent animate-pulse"></div>
      </div>
    </section>

    <!-- Editorial Atmosphere Subsection -->
    <section class="relative pt-12 sm:pt-16 pb-10 sm:pb-14 md:pb-16 bg-white text-[#141414] overflow-hidden">
      <!-- Top-Left Stacked Display Statement + Alegreya Subtext -->
      <div class="max-w-[1520px] mx-auto px-4 sm:px-10 lg:px-14">
        <div class="relative z-20">
          <h2 class="font-bacasime font-normal text-[clamp(2rem,8.8vw,3.75rem)] sm:text-6xl lg:text-[4.5rem] xl:text-[5rem] tracking-[0.02em] leading-[1.03] uppercase text-[#141414]">
            <span class="block">CAME FOR A CUT,</span>
            <span class="block">STAYED FOR</span>
            <span class="block">THE NIGHT.</span>
          </h2>

          <div class="mt-4 sm:mt-6 ml-4 sm:ml-6 lg:ml-10 space-y-1 font-alegreya text-base sm:text-lg lg:text-[1.25rem] text-[#24211E] leading-snug">
            <p>Not quite a wine bar.</p>
            <p>
              Not quite
              <span class="relative inline-block px-3 py-0.5 ml-1">
                <span class="relative z-10 italic">just a steakhouse.</span>
                <svg
                  class="pointer-events-none absolute inset-0 w-full h-full text-[#FF0000]"
                  viewBox="0 0 220 46"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M14 27C10 12 58 4 114 4C174 4 212 12 210 24C208 36 164 42 106 42C50 42 6 34 10 20C13 11 42 6 76 5"
                    stroke="currentColor"
                    stroke-width="1.65"
                    stroke-linecap="round"
                  />
                </svg>
              </span>
            </p>
          </div>
        </div>
      </div>

      <!-- Full-Width Photo Row Wrapper: Steak Pinned Statically to Rightmost Edge of Screen -->
      <div class="relative mt-8 sm:mt-10 w-full">
        <div
          aria-hidden="true"
          class="hidden sm:block pointer-events-none select-none absolute z-0 right-0 -top-[215px] md:-top-[270px] lg:-top-[320px] w-[540px] md:w-[660px] lg:w-[780px] aspect-[3/2]"
        >
          <img
            src="/steak-background.jpg"
            alt=""
            class="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 -rotate-90 w-[66.6667%] h-[150%] max-w-none mix-blend-multiply brightness-105 contrast-[1.04]"
          />
        </div>

        <div class="relative z-10 max-w-[1520px] mx-auto px-5 sm:px-10 lg:px-14">
          <div class="sm:mx-6 lg:mx-10 grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 lg:gap-6">
            <div class="aspect-[3/4] overflow-hidden bg-obsidian-950 shadow-sm">
              <img
                src="/info-picture.jpg"
                alt="Sommelier presenting Champagne and crystal coupes"
                class="lux-img-hover w-full h-full object-cover object-center"
                loading="lazy"
              />
            </div>

            <div class="aspect-[3/4] overflow-hidden bg-obsidian-950 shadow-sm">
              <img
                src="/info-picture2.jpg"
                alt="Chef slicing dry-aged steak tableside"
                class="lux-img-hover w-full h-full object-cover object-center"
                loading="lazy"
              />
            </div>

            <div class="aspect-[3/4] overflow-hidden bg-obsidian-950 shadow-sm">
              <img
                src="/info-picture3.jpg"
                alt="Open-flame kitchen preparation"
                class="lux-img-hover w-full h-full object-cover object-center"
                loading="lazy"
              />
            </div>
          </div>
        </div>
      </div>

      <!-- Bottom Split: Alegreya Copy (Left) + Stacked Closer (Right) -->
      <div class="max-w-[1520px] mx-auto px-5 sm:px-10 lg:px-14">
        <div class="mt-10 sm:mt-14 grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
          <div class="md:col-span-6 space-y-5 font-alegreya text-base sm:text-lg lg:text-[1.2rem] text-[#24211E] leading-[1.55] max-w-xl">
            <p>
              We sear 45-day dry-aged cuts over open flame and pour cellar reserves that hit their stride long after the city slows down.
            </p>
            <p>
              Settle into warm leather, low light, and the hum of a room where unhurried dinners turn into late conversations and nobody watches the clock.
            </p>
          </div>

          <div class="md:col-span-6 md:pr-6 lg:pr-10 md:text-right">
            <p class="font-bacasime font-normal text-[clamp(2rem,8.8vw,3.75rem)] sm:text-6xl lg:text-[4.25rem] xl:text-[4.75rem] tracking-[0.02em] leading-[1.03] uppercase text-[#141414]">
              <span class="block">EVENINGS</span>
              <span class="block">START HERE.</span>
              <span class="block">THE BEST ONES</span>
              <span class="relative inline-block pb-2.5">
                <span>LINGER.</span>
                <svg
                  class="pointer-events-none absolute left-0 bottom-0 w-full h-3.5 text-[#FF0000]"
                  viewBox="0 0 180 12"
                  fill="none"
                  preserveAspectRatio="none"
                  aria-hidden="true"
                >
                  <path
                    d="M3 8.5C48 4.5 118 3.5 177 6.5"
                    stroke="currentColor"
                    stroke-width="2.4"
                    stroke-linecap="round"
                  />
                </svg>
              </span>
            </p>
          </div>
        </div>
      </div>

      <!-- Full-Width Bright Red Asimovian Brand Closer -->
      <div class="mt-12 sm:mt-20 md:mt-24 w-full px-3 sm:px-0 py-1.5 select-none overflow-x-clip">
        <p class="font-asimovian font-normal uppercase text-[#FF0000] leading-[0.9] tracking-[0.02em] text-[clamp(1.75rem,10.2vw,15rem)]">
          <span class="block text-left whitespace-nowrap sm:-translate-x-[0.22em]">
            RODERICK
          </span>
          <span class="block text-right whitespace-nowrap sm:translate-x-[0.22em] mt-2 sm:mt-4">
            STEAKHOUSE
          </span>
        </p>
      </div>
    </section>

    <!-- Minimal Founder Section -->
    <section class="relative py-14 sm:py-24 md:py-28 px-5 sm:px-10 lg:px-14 bg-[#1A130D] text-ivory overflow-hidden">
      <!-- Subtle Warm Ambient Glow -->
      <div
        aria-hidden="true"
        class="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_24%_45%,rgba(197,160,89,0.07)_0%,transparent_58%)]"
      ></div>

      <div class="relative z-10 max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-12 md:gap-16 items-center">
        <!-- Left Column: Clean Portrait with Minimal Architectural Hairline -->
        <div class="md:col-span-5 flex justify-center md:justify-start">
          <div class="relative w-full max-w-sm md:max-w-[400px]">
            <div
              aria-hidden="true"
              class="hidden sm:block pointer-events-none absolute -bottom-3 -right-3 w-full h-full border border-brass-400/20"
            ></div>
            <div class="relative overflow-hidden bg-obsidian-950 border border-ivory/10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
              <img
                src="/rod.webp"
                alt="Founder Roderick Roxas Orfella Jr."
                class="w-full h-auto object-cover object-top"
                loading="lazy"
              />
            </div>
          </div>
        </div>

        <!-- Right Column: Minimal Editorial Narrative & Signature Strip -->
        <div class="md:col-span-7 flex flex-col items-center md:items-start text-center md:text-left">
          <div class="flex items-center gap-3 mb-6">
            <span class="w-8 h-[1px] bg-brass-400/60"></span>
            <span class="font-sans text-[10px] tracking-[0.32em] uppercase text-brass-300/85">
              The Founder
            </span>
          </div>

          <p class="font-alegreya text-base sm:text-lg lg:text-[1.18rem] text-ivory/90 leading-[1.68] max-w-lg text-justify">
            Founded by <strong class="font-semibold text-ivory">Roderick Roxas Orfella Jr.</strong>, Roderick’s Steakhouse grew from a love of fine steaks and the pleasure of dining well. We take pride in what we serve, from the care we put into choosing each cut to the way we prepare it to your liking. Fresh seasonal sides and wines chosen to complement the steaks complete the meal. We want you to feel welcome from the moment you take your seat, with every reason to linger over the last glass.
          </p>

          <!-- Minimal Signature -->
          <div class="w-full max-w-lg mt-8 pt-6 border-t border-ivory/10">
            <p class="font-italianno text-3xl text-ivory/95 leading-none">
              Roderick Roxas Orfella Jr.
            </p>
            <p class="mt-1.5 font-sans text-[10px] tracking-[0.26em] uppercase text-ivory/50">
              Founder &amp; Proprietor
            </p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
