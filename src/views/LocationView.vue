<script setup>
// Location, hours, and contact view

import { ClockCircleIcon } from '@solar-icons/vue/bold/clock-circle'
import { MapPointWaveIcon } from '@solar-icons/vue/bold/map-point-wave'
import { PhoneIcon } from '@solar-icons/vue/bold/phone'
import { LetterIcon } from '@solar-icons/vue/bold/letter'

const emit = defineEmits(['open-reserve'])
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory">
    <!-- Hero Banner: contact-hero.png + Bright Red Script Contacts -->
    <section class="relative w-full h-[260px] sm:h-[340px] md:h-[400px] lg:h-[440px] overflow-hidden bg-obsidian-950 flex items-center justify-center">
      <img
        src="/contact-hero.png"
        alt="Roderick Steakhouse culinary brigade"
        class="absolute inset-0 w-full h-full object-cover object-center"
      />
      <div class="absolute inset-0 bg-obsidian-950/20 pointer-events-none"></div>

      <h1 class="relative z-10 font-italianno text-6xl sm:text-7xl md:text-8xl lg:text-[7.25rem] text-[#FF0000] leading-none select-none drop-shadow-[0_2px_10px_rgba(0,0,0,0.28)]">
        Contacts
      </h1>
    </section>

    <!-- Get in Touch Split Section -->
    <section class="py-14 sm:py-16 md:py-20 px-5 sm:px-10 lg:px-14 bg-obsidian-950">
      <div class="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-10 items-start">
        <!-- Left Column: Stack Sans Headline + Subtext + Contact Details Grid -->
        <div class="lg:col-span-6">
          <h2 class="font-stack font-semibold text-4xl sm:text-5xl lg:text-[3.4rem] text-white tracking-tight leading-none">
            Get in Touch
          </h2>

          <p class="mt-5 font-alegreya text-base sm:text-lg lg:text-[1.22rem] text-ivory/90 leading-[1.68] max-w-xl">
            An unforgettable evening takes more than fire and prime cuts — it takes a brigade moving in quiet unison. From the grillmasters watching the embers to the sommeliers and hosts guiding every course, our team brings discipline, pride, and genuine warmth to every table.
          </p>

          <!-- 2x2 Contact & Service Grid -->
          <div class="mt-10 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-7 max-w-xl font-alegreya">
            <!-- Address -->
            <div class="flex items-start gap-3.5">
              <MapPointWaveIcon size="24" class="text-white flex-shrink-0 mt-0.5" />
              <p class="text-sm sm:text-[15px] text-ivory/90 leading-snug pt-0.5">
                Barangay Zapote, Biñan, Laguna, Philippines
              </p>
            </div>

            <!-- Email -->
            <div class="flex items-start gap-3.5">
              <LetterIcon size="24" class="text-white flex-shrink-0 mt-0.5" />
              <a
                href="mailto:concierge@rodericksteakhouse.ph"
                class="text-sm sm:text-[15px] text-ivory/90 hover:text-brass-300 transition-colors leading-snug pt-0.5 break-all"
              >
                concierge@rodericksteakhouse.ph
              </a>
            </div>

            <!-- Phones -->
            <div class="flex items-start gap-3.5">
              <PhoneIcon size="24" class="text-white flex-shrink-0 mt-0.5" />
              <div class="text-sm sm:text-[15px] text-ivory/85 space-y-1 leading-snug">
                <p><strong class="font-semibold text-white">Reservations</strong> +63 (2) 8888-7832</p>
                <p><strong class="font-semibold text-white">Concierge</strong> +63 917 800 RODERICK</p>
              </div>
            </div>

            <!-- Seating Hours -->
            <div class="flex items-start gap-3.5">
              <ClockCircleIcon size="24" class="text-white flex-shrink-0 mt-0.5" />
              <div class="text-sm sm:text-[15px] text-ivory/85 space-y-3 leading-snug">
                <div>
                  <p class="font-semibold text-white">Lunch Seating</p>
                  <p class="text-ivory/80">Wednesday – Sunday</p>
                  <p class="text-xs sm:text-[13px] text-ivory/65">11:30 AM – 2:30 PM (Last seating 1:45 PM)</p>
                </div>
                <div>
                  <p class="font-semibold text-white">Dinner Seating</p>
                  <p class="text-ivory/80">Monday – Sunday (Daily)</p>
                  <p class="text-xs sm:text-[13px] text-ivory/65">5:30 PM – 11:00 PM (Last seating 9:45 PM)</p>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- Right Column: Caption + contact-sub-section.jpg + Action Buttons -->
        <div class="lg:col-span-4 lg:col-start-9 flex flex-col">
          <p class="font-alegreya text-xs sm:text-sm text-ivory/70 mb-2">
            Know where to find us, the best there is.
          </p>

          <div class="aspect-[16/10] w-full overflow-hidden bg-obsidian-900 border border-ivory/10 shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
            <img
              src="/contact-sub-section.jpg"
              alt="Champagne tower pour at Roderick Steakhouse"
              class="w-full h-full object-cover object-center"
              loading="lazy"
            />
          </div>

          <div class="mt-6 space-y-3">
            <div class="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <button
                type="button"
                @click="emit('open-reserve')"
                class="w-full sm:w-auto sm:min-w-[165px] px-7 py-2.5 bg-white text-[#141414] border border-white font-alegreya text-sm sm:text-[15px] hover:bg-brass-300 hover:border-brass-300 active:scale-[0.98] transition-all"
              >
                Reserve a Table
              </button>

              <a
                href="mailto:concierge@rodericksteakhouse.ph"
                class="w-full sm:w-auto sm:min-w-[155px] px-7 py-2.5 bg-transparent text-white border border-white/75 font-alegreya text-sm sm:text-[15px] text-center hover:border-brass-300 hover:text-brass-300 active:scale-[0.98] transition-all"
              >
                Send Email
              </a>
            </div>

            <div>
              <a
                href="https://maps.google.com/?q=Barangay+Zapote,+Bi%C3%B1an,+Laguna"
                target="_blank"
                rel="noopener noreferrer"
                class="block sm:inline-block w-full sm:w-auto sm:min-w-[155px] px-7 py-2.5 bg-transparent text-white border border-white/75 font-alegreya text-sm sm:text-[15px] text-center hover:border-brass-300 hover:text-brass-300 active:scale-[0.98] transition-all"
              >
                View Maps
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>

    <!-- Full-Width Map Section -->
    <section class="w-full bg-obsidian-950">
      <div class="w-full overflow-hidden bg-obsidian-950">
        <img
          src="/map-section.png"
          alt="Location map for Barangay Zapote, Biñan, Laguna"
          class="w-full h-[280px] sm:h-[360px] md:h-[420px] lg:h-[460px] object-cover object-center scale-[1.01] block"
          loading="lazy"
        />
      </div>

      <div class="py-8 sm:py-10 px-5 sm:px-10 lg:px-14">
        <div class="max-w-5xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 md:gap-0 md:divide-x md:divide-ivory/15 items-center text-center">
          <p class="md:px-10 font-alegreya text-sm sm:text-base text-ivory/80 leading-relaxed max-w-md mx-auto">
            Located in Barangay Zapote, Biñan, Laguna — complimentary valet parking available at our private covered porte-cochère.
          </p>
          <p class="md:px-10 font-alegreya text-sm sm:text-base text-ivory/80 leading-relaxed max-w-md mx-auto">
            Located directly opposite the Grand Opera Plaza, adjacent to the Luxury Retail Promenade.
          </p>
        </div>
      </div>
    </section>
  </div>
</template>
