<script setup>
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { ShieldCheck, RefreshCw, Loader2, X, FileText } from 'lucide-vue-next'
import api from '../../composables/useApi'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import SkeletonBlock from '../../components/ui/SkeletonBlock.vue'

const router = useRouter()
const { logout } = useAuth()
const { clearAdminData } = useAdminData()

const logs = ref([])
const isLoading = ref(false)
const isRefreshing = ref(false)
const loadError = ref('')
const tableFilter = ref('all')
const currentPage = ref(1)
const lastPage = ref(1)
const totalCount = ref(0)
const selectedLog = ref(null)

const TABLE_FILTERS = [
  { id: 'all', label: 'All Events' },
  { id: 'reservations', label: 'Reservations' },
  { id: 'dining_tables', label: 'Tables' },
  { id: 'menu_items', label: 'Menu' },
  { id: 'inventory_transactions', label: 'Inventory' },
]

let fetchVersion = 0

const loadAuditLogs = async (refresh = false) => {
  const version = ++fetchVersion
  if (refresh) {
    isRefreshing.value = true
  } else {
    isLoading.value = true
  }
  loadError.value = ''

  try {
    const response = await api.get('/admin/audit-logs', {
      params: {
        page: currentPage.value,
        table_name: tableFilter.value,
      },
    })
    if (version !== fetchVersion) return
    logs.value = response.data.data || []
    lastPage.value = response.data.meta?.last_page || 1
    totalCount.value = response.data.meta?.total || 0
  } catch (err) {
    if (version !== fetchVersion) return
    if (err?.response?.status === 401 || err?.response?.status === 403) {
      clearAdminData()
      await logout()
      router.replace('/')
      return
    }
    loadError.value = err?.response?.data?.message || 'Unable to load audit log entries.'
  } finally {
    if (version === fetchVersion) {
      isLoading.value = false
      isRefreshing.value = false
    }
  }
}

onMounted(() => loadAuditLogs(false))

watch(tableFilter, () => {
  currentPage.value = 1
  loadAuditLogs(false)
})

const goToPage = (page) => {
  if (page < 1 || page > lastPage.value || page === currentPage.value) return
  currentPage.value = page
  loadAuditLogs(false)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const actionBadgeClass = (action) => {
  if (action === 'BOOKING_VOIDED' || action === 'MENU_ARCHIVED') {
    return 'bg-rose-500/10 text-rose-300 border-rose-500/40'
  }
  if (action === 'BOOKING_CREATED' || action === 'MENU_CREATED') {
    return 'bg-emerald-500/10 text-emerald-300 border-emerald-500/35'
  }
  return 'bg-brass-400/10 text-brass-300 border-brass-400/40'
}

const formatActionLabel = (action) => String(action || '').replace(/_/g, ' ')

const formatDateTime = (raw) => {
  if (!raw) return '—'
  return new Date(raw).toLocaleString()
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory flex flex-col">
    <AdminHeader :inert="Boolean(selectedLog)" />

    <main :inert="Boolean(selectedLog)" class="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-10 lg:px-14 py-6 sm:py-7 space-y-6">
      <!-- Top Header & Table Filter Strip -->
      <div class="flex flex-wrap items-end justify-between gap-4 pb-5 border-b border-ivory/10">
        <div>
          <p class="text-[10px] font-sans uppercase tracking-[0.28em] text-ivory/50">PostgreSQL Trigger Ledger</p>
          <h1 class="font-bacasime text-2xl sm:text-[1.75rem] tracking-[0.14em] text-ivory uppercase leading-none mt-1.5">
            Audit Log
          </h1>
        </div>

        <div class="flex flex-wrap items-center gap-2 w-full sm:w-auto">
          <div class="flex items-center gap-1.5 overflow-x-auto no-scrollbar flex-nowrap max-w-full font-sans text-[10px] uppercase tracking-[0.2em]">
            <button
              v-for="tab in TABLE_FILTERS"
              :key="tab.id"
              type="button"
              @click="tableFilter = tab.id"
              class="px-3.5 py-2 border transition-colors whitespace-nowrap flex-shrink-0"
              :class="tableFilter === tab.id
                ? 'bg-ivory/90 text-obsidian-950 border-ivory/90 font-semibold'
                : 'bg-obsidian-900 border-ivory/15 text-ivory/60 hover:text-ivory hover:border-ivory/35'"
            >
              {{ tab.label }}
            </button>
          </div>

          <button
            type="button"
            :disabled="isLoading || isRefreshing"
            :aria-busy="isRefreshing"
            @click="loadAuditLogs(true)"
            class="lux-btn min-w-[104px] justify-center px-3.5 py-2 border border-ivory/25 bg-obsidian-900 text-ivory/80 font-sans text-[10px] uppercase tracking-[0.2em] hover:border-ivory/65 hover:text-ivory inline-flex items-center gap-1.5 disabled:opacity-45"
          >
            <Loader2 v-if="isRefreshing" class="w-3.5 h-3.5 animate-spin" />
            <RefreshCw v-else class="w-3.5 h-3.5" />
            <span>{{ isRefreshing ? 'Refreshing...' : 'Refresh' }}</span>
          </button>
        </div>
      </div>

      <Transition name="alert-slide">
        <div v-if="loadError" role="alert" class="p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
          {{ loadError }}
        </div>
      </Transition>

      <!-- Structural Audit Table / Card Skeletons (replaces centered spinner box) -->
      <div v-if="isLoading" role="status" aria-label="Loading audit entries" class="border border-ivory/15 bg-obsidian-900 overflow-hidden">
        <div class="hidden md:grid grid-cols-12 gap-4 bg-obsidian-950 border-b border-ivory/10 px-4 py-3.5 text-ivory/55 font-sans uppercase text-[10px] tracking-[0.22em]">
          <span class="col-span-2">Timestamp</span>
          <span class="col-span-2">Action</span>
          <span class="col-span-2">Table / Record</span>
          <span class="col-span-2">Actor</span>
          <span class="col-span-3">Summary</span>
          <span class="col-span-1 text-right">Payload</span>
        </div>
        <div class="divide-y divide-ivory/10">
          <div v-for="n in 6" :key="`audit-skel-${n}`" class="p-4 grid grid-cols-2 md:grid-cols-12 gap-3 md:gap-4 items-center">
            <div class="md:col-span-2"><SkeletonBlock class="h-3.5 w-28" /></div>
            <div class="md:col-span-2"><SkeletonBlock class="h-5 w-28" /></div>
            <div class="md:col-span-2"><SkeletonBlock class="h-3.5 w-24" /></div>
            <div class="md:col-span-2 space-y-1.5">
              <SkeletonBlock class="h-3.5 w-24" />
              <SkeletonBlock class="h-2.5 w-32" />
            </div>
            <div class="col-span-2 md:col-span-3"><SkeletonBlock class="h-3.5" :class="n % 2 === 0 ? 'w-4/5' : 'w-full'" /></div>
            <div class="col-span-2 md:col-span-1 flex md:justify-end"><SkeletonBlock class="h-7 w-16" /></div>
          </div>
        </div>
      </div>

      <!-- Empty State -->
      <div
        v-else-if="logs.length === 0"
        class="py-16 px-4 bg-obsidian-900 border border-ivory/15 flex flex-col items-center justify-center gap-3 text-center"
      >
        <ShieldCheck class="w-7 h-7 text-ivory/35" />
        <p class="font-sans uppercase tracking-[0.2em] text-[10px] text-ivory/55">No audit entries recorded yet</p>
        <p class="font-alegreya text-sm text-ivory/50 max-w-md">
          Database triggers automatically record new bookings, table reassignments, admin voids, maintenance changes, menu edits, and inventory movements here.
        </p>
      </div>

      <!-- Audit Log Table -->
      <div v-else class="space-y-4">
        <div class="overflow-x-auto border border-ivory/15 bg-obsidian-900">
          <table class="audit-list w-full text-left text-xs">
            <thead class="bg-obsidian-950 border-b border-ivory/10 text-ivory/55 font-sans uppercase text-[10px] tracking-[0.22em]">
              <tr>
                <th class="px-4 py-3.5 font-medium">Timestamp</th>
                <th class="px-4 py-3.5 font-medium">Action</th>
                <th class="px-4 py-3.5 font-medium">Table / Record</th>
                <th class="px-4 py-3.5 font-medium">Actor</th>
                <th class="px-4 py-3.5 font-medium">Summary</th>
                <th class="px-4 py-3.5 font-medium text-right">Payload</th>
              </tr>
            </thead>
            <tbody class="divide-y divide-ivory/10">
              <tr v-for="entry in logs" :key="entry.id" class="hover:bg-ivory/[0.03] transition-colors">
                <td data-label="Timestamp" class="px-4 py-3.5 font-mono text-[11px] text-ivory/65 whitespace-nowrap">
                  {{ formatDateTime(entry.created_at) }}
                </td>
                <td data-label="Action" class="px-4 py-3.5 whitespace-nowrap">
                  <span class="inline-block px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider border" :class="actionBadgeClass(entry.action)">
                    {{ formatActionLabel(entry.action) }}
                  </span>
                </td>
                <td data-label="Table / Record" class="px-4 py-3.5 font-mono text-[11px] text-ivory/80 whitespace-nowrap">
                  {{ entry.table_name }} <span class="text-ivory/45">#{{ entry.record_id }}</span>
                </td>
                <td data-label="Actor" class="px-4 py-3.5">
                  <div class="text-ivory/90 font-alegreya text-sm leading-tight">{{ entry.actor_name }}</div>
                  <div v-if="entry.actor_email" class="font-mono text-[10px] text-ivory/50 mt-0.5">{{ entry.actor_email }}</div>
                </td>
                <td data-label="Summary" class="px-4 py-3.5 text-ivory/80 max-w-md break-words">
                  {{ entry.summary }}
                </td>
                <td class="px-4 py-3.5 text-right whitespace-nowrap">
                  <button
                    type="button"
                    @click="selectedLog = entry"
                    class="lux-btn px-3 py-1.5 border border-ivory/25 text-ivory/80 font-sans text-[10px] uppercase tracking-[0.18em] hover:border-ivory/70 hover:text-ivory inline-flex items-center gap-1.5"
                  >
                    <FileText class="w-3 h-3" />
                    <span>Diff</span>
                  </button>
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <!-- Pagination (15 per page) -->
        <div v-if="lastPage > 1" class="pt-1 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <span class="text-ivory/55">
            Page {{ currentPage }} of {{ lastPage }} ({{ totalCount }} entries)
          </span>
          <div class="flex items-center gap-1.5">
            <button
              type="button"
              @click="goToPage(currentPage - 1)"
              :disabled="currentPage === 1"
              class="px-3 py-1.5 border border-ivory/20 bg-obsidian-900 font-sans text-[10px] uppercase tracking-[0.18em] text-ivory/65 hover:text-ivory hover:border-ivory/50 disabled:opacity-35 transition-colors"
            >
              Prev
            </button>
            <button
              type="button"
              @click="goToPage(currentPage + 1)"
              :disabled="currentPage === lastPage"
              class="px-3 py-1.5 border border-ivory/20 bg-obsidian-900 font-sans text-[10px] uppercase tracking-[0.18em] text-ivory/65 hover:text-ivory hover:border-ivory/50 disabled:opacity-35 transition-colors"
            >
              Next
            </button>
          </div>
        </div>
      </div>
    </main>

    <!-- Audit Entry JSON Diff Modal -->
    <Transition name="lux-modal">
      <div
        v-if="selectedLog"
        role="dialog"
        aria-modal="true"
        aria-label="Audit entry details"
        class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-obsidian-950/85 backdrop-blur-sm"
        @keydown.esc.stop="selectedLog = null"
        @click.self="selectedLog = null"
      >
        <div class="lux-modal-panel w-full max-w-2xl bg-obsidian-900 border border-ivory/20 shadow-2xl overflow-hidden max-h-[88vh] flex flex-col">
        <div class="h-px w-full bg-gradient-to-r from-transparent via-brass-400/70 to-transparent flex-shrink-0"></div>
        <div class="px-6 py-4 border-b border-ivory/10 flex items-center justify-between gap-3">
          <div>
            <p class="font-mono text-[11px] text-brass-300">{{ selectedLog.table_name }} #{{ selectedLog.record_id }} • {{ formatDateTime(selectedLog.created_at) }}</p>
            <h2 class="font-bacasime text-lg uppercase tracking-[0.12em] text-ivory mt-0.5">{{ formatActionLabel(selectedLog.action) }}</h2>
          </div>
          <button type="button" aria-label="Close" @click="selectedLog = null" class="p-1 text-ivory/55 hover:text-ivory transition-colors">
            <X class="w-4 h-4" />
          </button>
        </div>

        <div class="p-6 overflow-y-auto space-y-4 text-xs">
          <div class="p-3.5 bg-obsidian-950 border border-ivory/10 space-y-1">
            <div class="text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/50">Summary</div>
            <p class="text-ivory/90 text-sm font-alegreya">{{ selectedLog.summary }}</p>
            <p class="font-mono text-[11px] text-ivory/55">Actor: {{ selectedLog.actor_name }} <span v-if="selectedLog.actor_email">({{ selectedLog.actor_email }})</span></p>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div class="min-w-0 space-y-1.5">
              <div class="text-[10px] font-sans uppercase tracking-[0.2em] text-ivory/50">Before (old_data)</div>
              <pre class="p-3 bg-obsidian-950 border border-ivory/10 font-mono text-[11px] text-ivory/75 overflow-x-auto whitespace-pre-wrap break-all">{{ selectedLog.old_data ? JSON.stringify(selectedLog.old_data, null, 2) : 'null (new record)' }}</pre>
            </div>
            <div class="min-w-0 space-y-1.5">
              <div class="text-[10px] font-sans uppercase tracking-[0.2em] text-brass-300">After (new_data)</div>
              <pre class="p-3 bg-obsidian-950 border border-ivory/10 font-mono text-[11px] text-emerald-200/90 overflow-x-auto whitespace-pre-wrap break-all">{{ selectedLog.new_data ? JSON.stringify(selectedLog.new_data, null, 2) : 'null' }}</pre>
            </div>
          </div>
        </div>
      </div>
      </div>
    </Transition>
  </div>
</template>

<style scoped>
@media (max-width: 767px) {
  .audit-list thead {
    position: absolute;
    width: 1px;
    height: 1px;
    clip-path: inset(50%);
    overflow: hidden;
  }
  .audit-list tbody, .audit-list tr { display: block; }
  .audit-list tbody tr {
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    align-items: start;
    gap: .8rem;
    padding: 1rem;
  }
  .audit-list td { padding: 0; white-space: normal; overflow-wrap: anywhere; }
  .audit-list td[data-label="Summary"],
  .audit-list td:last-child { grid-column: 1 / -1; }
  .audit-list td:last-child { text-align: left; }
  .audit-list td[data-label]::before {
    display: block;
    content: attr(data-label);
    margin-bottom: .2rem;
    font: .65rem sans-serif;
    text-transform: uppercase;
    letter-spacing: .12em;
    color: #b4afa4;
  }
}
</style>
