// Presentation-only rows for a cold load. Text reserves natural line breaks, and the
// view renders these through the same responsive markup as the incoming records.
const rows = (count, fields) => Array.from({ length: count }, (_, i) => ({
  ...fields, id: `placeholder-${i}`,
}))

export const dishRows = rows(6, {
  name: 'Dry-Aged Ribeye Steak', description: 'A dry-aged cut served with seasonal vegetables and a house sauce.',
  category: 'Steaks', price: 1500, is_available: true, stock_remaining: 12,
})

export const menuGroups = ['Steaks', 'Wines', 'Sides', 'Desserts'].map((name, i) => ({
  id: `category-placeholder-${i}`, name, items: dishRows, totalCount: dishRows.length,
}))

export const stockGroups = [{
  key: 'stock-placeholder', name: 'Steaks', totalCount: 6,
  items: rows(6, { item_name: 'Dry-Aged Ribeye Steak', category: 'Steaks', current_stock: 12 }),
}]

export const bookingRows = rows(5, {
  customer: { name: 'Reservation Guest' }, attendee_name: 'Reservation Guest', reservation_code: 'RSH-000000-0000000000',
  status: 'confirmed',
  dining_area: 'Main Dining Hall', reservation_date: '0000-00-00', time_slot: '00:00:00',
  duration_minutes: 120, guest_count: 4, assigned_table: 'T-00', total_amount: 1500,
  payments: [{ payment_method: 'card', payment_reference_no: 'CARD-00000000', status: 'verified' }],
})

export const zoneRows = rows(4, { name: 'Main Dining Hall', required_table_deposit: 1500, active_tables_count: 2, max_capacity: 6 })
export const tableGroups = [{
  id: 'area-placeholder', name: 'Main Dining Hall',
  tables: rows(6, { table_number: 'T-00', min_capacity: 2, max_capacity: 6 }),
}]

export const slotRows = ['11:30 AM', '1:00 PM', '5:30 PM', '7:00 PM', '8:30 PM'].map(display_time => ({
  time_slot: display_time, display_time, remaining_tables: 2, is_available: true,
}))
