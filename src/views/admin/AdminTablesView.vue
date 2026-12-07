<script setup>
import { tableGroups } from '../../utils/skeletonLayout'
import { computed, onMounted, ref } from 'vue'
import { Loader2 } from 'lucide-vue-next'
import AdminHeader from '../../components/admin/AdminHeader.vue'
import { useAdminData } from '../../composables/useAdminData'
import api from '../../composables/useApi'

const { tables, isLoading, isRefreshing, loadError, loadOverview } = useAdminData()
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
onMounted(() => loadOverview(true).catch(() => {}))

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
    <main class="max-w-[1440px] mx-auto px-5 sm:px-10 lg:px-14 py-7 space-y-6">
      <header class="pb-5 border-b border-ivory/10">
        <h1 class="font-bacasime text-3xl uppercase tracking-[0.14em]">Tables</h1>
        <p class="mt-2 text-sm text-ivory/65">Reassign upcoming bookings before taking a table out of service.</p>
      </header>
      <p v-if="tableServiceError || loadError" role="alert" class="text-rose-300">{{ tableServiceError || loadError }}</p>
      <p v-if="loadingTables" class="sr-only" role="status">Loading tables</p>
      <p v-else-if="!tables.length && !loadError">No tables found.</p>
      <section v-for="area in loadingTables ? tableGroups : diningAreas" :class="{ 'skeleton-layout': loadingTables }" :inert="loadingTables" :key="area.id" :aria-labelledby="'area-' + area.id">
        <h2 :id="'area-' + area.id" class="font-bacasime text-xl mb-3"><span data-skeleton-text>{{ area.name }}</span> <span class="font-sans text-xs text-ivory/60"><span data-skeleton-text>({{ area.tables.length }})</span></span></h2>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
          <div v-for="table in area.tables" :key="table.id" class="border border-ivory/15 p-3 flex items-center justify-between gap-3">
            <div><p class="text-xs"><span data-skeleton-text>{{ table.table_number }} · {{ table.min_capacity }}–{{ table.max_capacity }} guests</span></p><p class="text-xs text-ivory/60"><span data-skeleton-text>{{ table.status === 'maintenance' ? 'Out of service' : 'In service' }}</span></p></div>
            <button data-skeleton-box type="button" :disabled="tableServiceBusy !== null" :aria-label="`${table.status === 'maintenance' ? 'Enable' : 'Disable'} table ${table.table_number}`" @click="toggleTableService(table)" class="border border-ivory/25 px-3 py-2 text-xs inline-flex items-center gap-1.5 disabled:opacity-50" :aria-busy="tableServiceBusy === table.id">
              <Loader2 v-if="tableServiceBusy === table.id" class="w-3.5 h-3.5 animate-spin" />
              <span>{{ tableServiceBusy === table.id ? (table.status === 'maintenance' ? 'Enabling...' : 'Disabling...') : (table.status === 'maintenance' ? 'Enable' : 'Disable') }}</span>
            </button>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>
