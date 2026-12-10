<script setup>
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { Loader2 } from 'lucide-vue-next'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import SkeletonBlock from '../../components/ui/SkeletonBlock.vue'
import { useAuth } from '../../composables/useAuth'
import { useAdminData } from '../../composables/useAdminData'
import api from '../../composables/useApi'

const router = useRouter()
const { logout } = useAuth()
const { tables, isLoading, isRefreshing, loadError, loadOverview, clearAdminData } = useAdminData()
const loadingTables = computed(() => !tables.value.length && (isLoading.value || isRefreshing.value))
const diningAreas = computed(() => {
  const groups = new Map()
  for (const table of tables.value) {
    if (!groups.has(table.dining_area_id)) {
      groups.set(table.dining_area_id, { id: table.dining_area_id, name: table.dining_area, tables: [] })
    }
    groups.get(table.dining_area_id).tables.push(table)
  }
  return [...groups.values()]
})
onMounted(async () => {
  try {
    await loadOverview(true)
  } catch (err) {
    if (err?.response?.status === 401 || err?.response?.status === 403) {
      clearAdminData()
      await logout()
      router.replace('/')
    }
  }
})

const tableServiceBusy = ref(null)
const tableServiceError = ref('')
const toggleTableService = async (table) => {
  if (tableServiceBusy.value !== null) return
  tableServiceBusy.value = table.id
  tableServiceError.value = ''
  try {
    const current = table.status === 'maintenance' ? 'maintenance' : 'available'
    await api.patch(`/admin/tables/${table.id}/service`, {
      status: current === 'maintenance' ? 'available' : 'maintenance', expected_status: current,
    })
    await loadOverview(true)
  } catch (error) {
    tableServiceError.value = error?.response?.data?.message || 'Unable to update table service status.'
    loadOverview(true).catch(() => {})
  } finally { tableServiceBusy.value = null }
}
</script>

<template>
  <div class="min-h-screen bg-obsidian-950 text-ivory">
    <AdminHeader />
    <main class="max-w-[1440px] mx-auto px-4 sm:px-10 lg:px-14 py-6 sm:py-7 space-y-6">
      <header class="pb-5 border-b border-ivory/10">
        <h1 class="font-bacasime text-3xl uppercase tracking-[0.14em]">Tables</h1>
        <p class="mt-2 text-sm text-ivory/65">Reassign upcoming bookings before taking a table out of service.</p>
      </header>
      <Transition name="alert-slide">
        <div v-if="tableServiceError || loadError" role="alert" class="p-3.5 bg-rose-950/60 border border-rose-500/45 text-rose-200 text-xs">
          {{ tableServiceError || loadError }}
        </div>
      </Transition>

      <!-- Structural table zone skeletons -->
      <div v-if="loadingTables" role="status" aria-label="Loading tables" class="space-y-7">
        <div v-for="z in 2" :key="`area-skel-${z}`" class="space-y-3">
          <div class="flex items-center gap-2.5">
            <SkeletonBlock class="h-5 w-44" />
            <SkeletonBlock class="h-3.5 w-10" />
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            <div v-for="n in 3" :key="`table-skel-${z}-${n}`" class="bg-obsidian-900/50 border border-ivory/10 p-3.5 flex items-center justify-between gap-3">
              <div class="space-y-2 flex-1 min-w-0">
                <SkeletonBlock class="h-3.5 w-32" />
                <SkeletonBlock class="h-3 w-20" />
              </div>
              <SkeletonBlock class="h-8 w-20 flex-shrink-0" />
            </div>
          </div>
        </div>
      </div>

      <p v-else-if="!tables.length && !loadError" class="text-sm text-ivory/60">No tables found.</p>

      <section v-else v-for="area in diningAreas" :key="area.id" :aria-labelledby="'area-' + area.id">
        <h2 :id="'area-' + area.id" class="font-bacasime text-xl mb-3">{{ area.name }} <span class="font-sans text-xs text-ivory/60">({{ area.tables.length }})</span></h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          <div v-for="table in area.tables" :key="table.id" class="lux-card-hover bg-obsidian-900/45 border border-ivory/15 p-3.5 flex items-center justify-between gap-3">
            <div class="min-w-0 flex-1">
              <p class="text-xs font-medium text-ivory truncate">{{ table.table_number }} · {{ table.min_capacity }}–{{ table.max_capacity }} guests</p>
              <p class="text-xs mt-0.5 inline-flex items-center gap-1.5" :class="table.status === 'maintenance' ? 'text-amber-300/85' : 'text-emerald-300/85'">
                <span class="w-1.5 h-1.5 rounded-full" :class="table.status === 'maintenance' ? 'bg-amber-400' : 'bg-emerald-400'"></span>
                <span>{{ table.status === 'maintenance' ? 'Out of service' : 'In service' }}</span>
              </p>
            </div>
            <button
              type="button"
              :disabled="tableServiceBusy !== null"
              :aria-label="`${table.status === 'maintenance' ? 'Enable' : 'Disable'} table ${table.table_number}`"
              @click="toggleTableService(table)"
              class="lux-btn min-w-[84px] justify-center border border-ivory/25 px-3 py-2 text-xs hover:border-ivory/65 hover:text-ivory inline-flex items-center gap-1.5 disabled:opacity-50"
              :aria-busy="tableServiceBusy === table.id"
            >
              <Loader2 v-if="tableServiceBusy === table.id" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ tableServiceBusy === table.id ? (table.status === 'maintenance' ? 'Enabling...' : 'Disabling...') : (table.status === 'maintenance' ? 'Enable' : 'Disable') }}</span>
            </button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
