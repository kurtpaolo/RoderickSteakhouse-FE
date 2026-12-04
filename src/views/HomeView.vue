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
    <section class="relative min-h-[92vh] flex flex-col items-center justify-center text-center px-4 sm:px-6 overflow-hidden">
      <!-- Background Image with Dark Cellar & Wood Warmth Vignette -->
      <div 
        class="absolute inset-0 bg-cover bg-center opacity-30 transform scale-105 transition-transform duration-1000"
        style="background-image: url('https://images.unsplash.com/photo-1510812431401-41d2bd2722f3?auto=format&fit=crop&w=2000&q=80');"
      ></div>
      
      <!-- Luxury Dark Gradients for Readability and Depth -->
      <div class="absolute inset-0 bg-gradient-to-b from-obsidian-950/90 via-obsidian-950/70 to-obsidian-950"></div>
      <div class="absolute inset-0 bg-[radial-gradient(circle_at_center,rgba(197,160,89,0.06)_0%,transparent_70%)] pointer-events-none"></div>

      <!-- Center Branding Block (Clean Typography, No Logo, Elegant Hierarchy) -->
      <div class="relative z-10 max-w-4xl mx-auto flex flex-col items-center px-4">
        
        <!-- Typography Container (RODERICK defines width; STEAKHOUSE fills 90%) -->
        <div class="inline-flex flex-col items-center w-full max-w-fit">
          <!-- Brand Name: RODERICK (Not Bold) -->
          <h1 class="font-cinzel text-3xl sm:text-6xl md:text-7xl font-normal tracking-[0.18em] sm:tracking-[0.2em] text-ivory uppercase drop-shadow-md text-center whitespace-nowrap">
            RODERICK
          </h1>

          <!-- Fine Gold Dividing Line with Center Diamond (Wolfgang's Line) -->
          <div class="w-full my-3 sm:my-4 flex items-center justify-center">
            <div class="h-[1px] flex-1 bg-gradient-to-r from-transparent via-brass-400/60 to-brass-400"></div>
            <span class="px-3 text-brass-400 text-xs">◆</span>
            <div class="h-[1px] flex-1 bg-gradient-to-l from-transparent via-brass-400/60 to-brass-400"></div>
          </div>

          <!-- Subtitle: STEAKHOUSE (Fills exactly 90% of RODERICK's length) -->
          <div 
            class="w-[90%] flex justify-between font-cinzel text-base sm:text-xl md:text-2xl font-normal text-ivory/95 select-none"
            aria-label="STEAKHOUSE"
          >
            <span>S</span>
            <span>T</span>
            <span>E</span>
            <span>A</span>
            <span>K</span>
            <span>H</span>
            <span>O</span>
            <span>U</span>
            <span>S</span>
            <span>E</span>
          </div>

          <!-- Founder Attribution -->
          <p class="mt-3 text-[10px] sm:text-xs tracking-[0.35em] uppercase text-brass-400 font-sans font-light text-center">
            BY RODERICK ROXAS ORFELLA
          </p>
        </div>

        <!-- Call to Action Buttons: Reserve Now || Explore the Cuts -->
        <div class="mt-10 sm:mt-12 flex flex-col sm:flex-row items-center gap-4 sm:gap-6 w-full sm:w-auto">
          <!-- Reserve Now Button (Wolfgang's Rectangular Bordered Button) -->
          <button
            @click="emit('open-reserve')"
            class="w-full sm:w-auto min-w-[200px] px-8 py-3.5 border-2 border-brass-400 bg-obsidian-950/60 text-brass-300 font-cinzel text-xs font-semibold tracking-[0.25em] uppercase hover:bg-brass-400 hover:text-obsidian-950 active:scale-95 transition-all shadow-lg"
          >
            RESERVE NOW
          </button>

          <!-- Explore the Cuts Button -->
          <button
            @click="goToMenu"
            class="w-full sm:w-auto min-w-[200px] px-8 py-3.5 border border-ivory/30 bg-transparent text-ivory/90 font-cinzel text-xs font-semibold tracking-[0.25em] uppercase hover:border-brass-400 hover:text-brass-300 active:scale-95 transition-all"
          >
            EXPLORE THE CUTS
          </button>
        </div>

      </div>

      <!-- Subtle Bottom Scroll Hint -->
      <div class="absolute bottom-6 left-1/2 -translate-x-1/2 flex flex-col items-center opacity-40 hover:opacity-80 transition-opacity cursor-pointer" @click="goToAbout">
        <span class="text-[9px] uppercase tracking-[0.25em] text-ivory mb-1 font-sans">The Story</span>
        <div class="w-[1px] h-6 bg-gradient-to-b from-brass-400 to-transparent animate-pulse"></div>
      </div>
    </section>

    <!-- Founder overview -->
    <section class="py-20 md:py-28 px-4 sm:px-6 lg:px-8 bg-[#F5F2EB] text-[#1A1816]">
      <div class="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-10 md:gap-14 items-center">
        
        <!-- Left Column: Framed Portrait of Founder (rod.webp) -->
        <div class="md:col-span-5 flex justify-center">
          <div class="relative p-2 bg-white border border-[#D9D2C3] shadow-xl w-full max-w-sm">
            <!-- Inner Framed Image -->
            <div class="overflow-hidden border border-[#E8E2D6] bg-[#161412]">
              <img 
                src="/rod.webp" 
                alt="Founder Roderick Roxas Orfella" 
                class="w-full h-auto object-cover object-top filter brightness-95 contrast-105 hover:scale-[1.02] transition-transform duration-700"
                loading="lazy"
              />
            </div>
            <!-- Caption / Plate -->
            <div class="pt-3 pb-1 text-center">
              <p class="font-cinzel text-xs font-bold tracking-widest text-[#1A1816] uppercase">
                Roderick Roxas Orfella
              </p>
              <p class="text-[10px] uppercase tracking-widest text-[#8C651E] font-sans mt-0.5">
                Founder & Proprietor
              </p>
            </div>
          </div>
        </div>

        <!-- Right Column: Clean Typography & Story Narrative -->
        <div class="md:col-span-7 flex flex-col items-center md:items-start text-center md:text-left space-y-5">
          
          <!-- Kicker: — ABOUT — -->
          <div class="flex items-center gap-3">
            <span class="w-8 h-[1px] bg-[#8C651E]/60"></span>
            <span class="text-xs uppercase tracking-[0.3em] font-cinzel font-semibold text-[#8C651E]">
              ABOUT
            </span>
            <span class="w-8 h-[1px] bg-[#8C651E]/60"></span>
          </div>

          <!-- Section Heading -->
          <h2 class="font-cinzel text-2xl sm:text-3xl md:text-4xl font-bold tracking-[0.16em] text-[#1A1816] uppercase leading-tight">
            RODERICK'S STEAKHOUSE
          </h2>

          <!-- Body Copy (Clean, refined, Wolfgang-style brevity) -->
          <p class="text-sm sm:text-base text-[#3E3832] font-serif leading-relaxed max-w-xl">
            Founded by <strong>Roderick Roxas Orfella</strong>, Roderick Steak House represents the pinnacle of artisanal butchery and dry-aged steak excellence in the Philippines. We pride ourselves on our renowned USDA Prime steaks dry-aged for up to 45 days in custom Himalayan salt chambers, paired with fresh seasonal delicacies and an award-winning cellar reserve.
          </p>

          <!-- Read More Button (Wolfgang's Rectangular Bordered Button) -->
          <div class="pt-2">
            <button
              @click="goToAbout"
              class="px-8 py-3 border border-[#1A1816] bg-transparent text-[#1A1816] font-cinzel text-xs font-bold tracking-[0.25em] uppercase hover:bg-[#1A1816] hover:text-[#F5F2EB] active:scale-95 transition-all shadow-sm"
            >
              READ MORE
            </button>
          </div>

        </div>

      </div>
    </section>
  </div>
</template>
