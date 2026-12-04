<script setup>
// Location, hours, and policies view

import { MapPin, Clock, Phone, Mail, Car, Shield, CalendarCheck } from 'lucide-vue-next'

const emit = defineEmits(['open-reserve'])
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory">
    <section class="pt-6 pb-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto">
      <div class="mb-8 flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-brass-400/15">
        <h1 class="font-cinzel text-base sm:text-lg tracking-[0.18em] text-ivory uppercase">
          Location &amp; Hours
        </h1>
        <span class="text-[11px] font-mono text-ivory-muted">
          Know where to find us, the best there is.
        </span>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
        
        <!-- Card 1: Dining Hours -->
        <div class="p-8 bg-espresso border border-brass-400/30 shadow-xl flex flex-col justify-between">
          <div>
            <div class="w-10 h-10 border border-brass-400/50 rounded flex items-center justify-center text-brass-400 mb-6">
              <Clock class="w-5 h-5" />
            </div>
            <h2 class="font-cinzel text-lg font-bold tracking-widest text-ivory uppercase mb-4">
              Dining Hours
            </h2>
            
            <div class="space-y-4 text-xs sm:text-sm font-serif">
              <div>
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Lunch Seating
                </p>
                <p class="text-ivory mt-1">Wednesday – Sunday</p>
                <p class="text-ivory-muted text-xs">11:30 AM – 2:30 PM (Last seating 1:45 PM)</p>
              </div>

              <div class="pt-2 border-t border-brass-400/10">
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Dinner Seating
                </p>
                <p class="text-ivory mt-1">Monday – Sunday (Daily)</p>
                <p class="text-ivory-muted text-xs">5:30 PM – 11:00 PM (Last seating 9:45 PM)</p>
              </div>

              <div class="pt-2 border-t border-brass-400/10">
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Wine & Cellar Lounge
                </p>
                <p class="text-ivory mt-1">Friday & Saturday Nights</p>
                <p class="text-ivory-muted text-xs">Open until 1:00 AM</p>
              </div>
            </div>
          </div>

          <div class="mt-8 pt-4 border-t border-brass-400/20">
            <button
              @click="emit('open-reserve')"
              class="w-full py-2.5 bg-brass-400 text-obsidian-950 font-cinzel text-xs font-bold tracking-widest uppercase hover:bg-brass-300 transition-colors"
            >
              Reserve a Table
            </button>
          </div>
        </div>

        <!-- Card 2: Location & Address -->
        <div class="p-8 bg-espresso border border-brass-400/30 shadow-xl flex flex-col justify-between">
          <div>
            <div class="w-10 h-10 border border-brass-400/50 rounded flex items-center justify-center text-brass-400 mb-6">
              <MapPin class="w-5 h-5" />
            </div>
            <h2 class="font-cinzel text-lg font-bold tracking-widest text-ivory uppercase mb-4">
              Our Location
            </h2>

            <div class="space-y-4 text-xs sm:text-sm font-serif">
              <div>
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Restaurant Address
                </p>
                <p class="text-ivory font-medium mt-1 leading-relaxed">
                  45 Grand Reserve Boulevard<br/>
                  Bonifacio Global City, Taguig<br/>
                  1634 Metro Manila, Philippines
                </p>
              </div>

              <div class="pt-2 border-t border-brass-400/10">
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Landmark References
                </p>
                <p class="text-ivory-muted text-xs leading-relaxed mt-1">
                  Located directly opposite the Grand Opera Plaza, adjacent to the Luxury Retail Promenade.
                </p>
              </div>

              <div class="pt-2 border-t border-brass-400/10">
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Arrival & Parking
                </p>
                <p class="text-ivory-muted text-xs leading-relaxed mt-1">
                  Complimentary valet parking available at our private covered porte-cochère.
                </p>
              </div>
            </div>
          </div>

          <div class="mt-8 pt-4 border-t border-brass-400/20">
            <a
              href="https://maps.google.com" 
              target="_blank"
              class="w-full py-2.5 border border-ivory/30 text-ivory font-cinzel text-xs font-bold tracking-widest uppercase hover:border-brass-400 hover:text-brass-400 transition-colors block text-center"
            >
              View on Google Maps
            </a>
          </div>
        </div>

        <!-- Card 3: Contact & Direct Inquiries -->
        <div class="p-8 bg-espresso border border-brass-400/30 shadow-xl flex flex-col justify-between">
          <div>
            <div class="w-10 h-10 border border-brass-400/50 rounded flex items-center justify-center text-brass-400 mb-6">
              <Phone class="w-5 h-5" />
            </div>
            <h2 class="font-cinzel text-lg font-bold tracking-widest text-ivory uppercase mb-4">
              Direct Contact
            </h2>

            <div class="space-y-4 text-xs sm:text-sm font-serif">
              <div>
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Reservations & Inquiries
                </p>
                <p class="text-ivory font-mono mt-1">+63 (2) 8888-7832</p>
                <p class="text-ivory-muted text-xs">Lines open daily 10:00 AM – 9:00 PM</p>
              </div>

              <div class="pt-2 border-t border-brass-400/10">
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Concierge & VIP Tables
                </p>
                <p class="text-ivory font-mono mt-1">+63 917 800 RODERICK</p>
                <p class="text-ivory-muted text-xs">Dedicated liaison for Wine Vault & Mezzanine</p>
              </div>

              <div class="pt-2 border-t border-brass-400/10">
                <p class="text-brass-400 font-sans font-semibold tracking-wider uppercase text-[11px]">
                  Electronic Mail
                </p>
                <p class="text-ivory font-mono text-xs mt-1">concierge@rodericksteakhouse.ph</p>
                <p class="text-ivory-muted text-xs">Response guaranteed within 4 hours</p>
              </div>
            </div>
          </div>

          <div class="mt-8 pt-4 border-t border-brass-400/20">
            <a
              href="mailto:concierge@rodericksteakhouse.ph"
              class="w-full py-2.5 border border-ivory/30 text-ivory font-cinzel text-xs font-bold tracking-widest uppercase hover:border-brass-400 hover:text-brass-400 transition-colors block text-center"
            >
              Send an Email
            </a>
          </div>
        </div>

      </div>
    </section>

    <!-- Dining Standards & Guest Protocol (Policies) -->
    <section class="py-16 px-4 sm:px-6 lg:px-8 bg-espresso-950 border-t border-brass-400/15">
      <div class="max-w-4xl mx-auto">
        <div class="text-center mb-10">
          <span class="text-xs uppercase tracking-[0.3em] text-brass-400 font-sans font-medium">
            Hospitality Standards
          </span>
          <h2 class="font-cinzel text-xl sm:text-3xl font-bold tracking-wider text-ivory uppercase mt-1">
            Guest Guidelines & Dining Policies
          </h2>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs sm:text-sm font-serif">
          <div class="p-6 bg-obsidian-950 border border-brass-400/20">
            <div class="flex items-center gap-2 mb-2 text-brass-400 font-sans font-semibold text-xs tracking-wider uppercase">
              <Shield class="w-4 h-4" />
              <span>Dress Code</span>
            </div>
            <p class="text-ivory-muted leading-relaxed">
              We request that guests adhere to a <strong>Smart Casual to Elegant</strong> dress code. Collared shirts, tailored trousers, and dress shoes are encouraged. Athletic gym attire, beachwear, and rubber flip-flops are politely discouraged.
            </p>
          </div>

          <div class="p-6 bg-obsidian-950 border border-brass-400/20">
            <div class="flex items-center gap-2 mb-2 text-brass-400 font-sans font-semibold text-xs tracking-wider uppercase">
              <CalendarCheck class="w-4 h-4" />
              <span>Reservation Deposit</span>
            </div>
            <p class="text-ivory-muted leading-relaxed">
              To honor our butchery preparations and prevent no-shows, reservations require a holding deposit of <strong>₱1,000</strong> via GCash (Maya, Bank Transfer, and Card not available yet). This amount is <strong>100% credited</strong> toward your final dining bill.
            </p>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
