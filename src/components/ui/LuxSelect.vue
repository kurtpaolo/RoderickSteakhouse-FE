<script setup>
import { ref, computed, watch, nextTick, onBeforeUnmount } from 'vue'
import { ChevronDown, Check } from 'lucide-vue-next'

const selectId = `lux-select-${crypto.randomUUID()}`
const props = defineProps({
  id: { type: String, default: '' },
  ariaLabel: { type: String, default: '' },
  ariaDescribedby: { type: String, default: '' },
  modelValue: {
    type: [String, Number, null],
    default: null,
  },
  options: {
    type: Array,
    default: () => [],
  },
  placeholder: {
    type: String,
    default: 'Select option',
  },
  emptyText: {
    type: String,
    default: 'No options available',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
  error: {
    type: Boolean,
    default: false,
  },
  mono: {
    type: Boolean,
    default: false,
  },
  triggerClass: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['update:modelValue', 'change', 'blur'])

const isOpen = ref(false)
const isUpward = ref(false)
const triggerRef = ref(null)
const menuRef = ref(null)
const menuStyle = ref({})
const highlightedIndex = ref(-1)

const isSelected = (val) => {
  if (val === props.modelValue) return true
  if (val === null || val === undefined || val === '' || props.modelValue === null || props.modelValue === undefined || props.modelValue === '') {
    return false
  }
  return String(val) === String(props.modelValue)
}

const selectedOption = computed(() => {
  return props.options.find(opt => isSelected(opt.value)) || null
})

const displayLabel = computed(() => {
  if (selectedOption.value) return selectedOption.value.label
  if (props.options.length === 0 && props.emptyText) return props.emptyText
  return props.placeholder
})

const updatePosition = () => {
  const el = triggerRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const spaceBelow = window.innerHeight - rect.bottom
  const menuHeight = Math.min(240, Math.max(44, props.options.length * 36 + 10))
  const openUpward = spaceBelow < menuHeight + 12 && rect.top > spaceBelow
  isUpward.value = openUpward

  menuStyle.value = {
    position: 'fixed',
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    ...(openUpward
      ? { bottom: `${window.innerHeight - rect.top + 4}px` }
      : { top: `${rect.bottom + 4}px` }),
  }
}

const attachListeners = () => {
  document.addEventListener('pointerdown', handleClickOutside)
  window.addEventListener('resize', handleViewportChange)
  window.addEventListener('scroll', handleViewportChange, true)
}

const detachListeners = () => {
  document.removeEventListener('pointerdown', handleClickOutside)
  window.removeEventListener('resize', handleViewportChange)
  window.removeEventListener('scroll', handleViewportChange, true)
}

const openMenu = async () => {
  if (props.disabled) return
  isOpen.value = true
  const currentIdx = props.options.findIndex(o => isSelected(o.value) && !o.disabled)
  highlightedIndex.value = currentIdx >= 0 ? currentIdx : props.options.findIndex(o => !o.disabled)
  attachListeners()
  await nextTick()
  updatePosition()
}

const closeMenu = (notifyBlur = false) => {
  if (!isOpen.value) return
  isOpen.value = false
  detachListeners()
  if (notifyBlur) emit('blur')
}

const handleTriggerBlur = (e) => {
  const nextFocused = e?.relatedTarget
  if (isOpen.value && nextFocused && menuRef.value?.contains(nextFocused)) return
  if (!isOpen.value) emit('blur')
}

const toggleMenu = () => {
  if (isOpen.value) {
    closeMenu()
  } else {
    openMenu()
  }
}

const selectOption = (opt) => {
  if (!opt || opt.disabled) return
  emit('update:modelValue', opt.value)
  emit('change', opt.value)
  closeMenu()
  triggerRef.value?.focus()
}

const moveHighlight = (step) => {
  if (props.options.length === 0) return
  let idx = highlightedIndex.value
  for (let i = 0; i < props.options.length; i++) {
    idx = (idx + step + props.options.length) % props.options.length
    if (!props.options[idx].disabled) {
      highlightedIndex.value = idx
      break
    }
  }
}

const handleKeydown = (e) => {
  if (props.disabled) return
  if (isOpen.value && (e.key === 'Home' || e.key === 'End')) {
    e.preventDefault()
    const enabled = props.options.map((o, i) => o.disabled ? -1 : i).filter(i => i >= 0)
    highlightedIndex.value = e.key === 'Home' ? enabled[0] ?? -1 : enabled.at(-1) ?? -1
    return
  }
  if (e.key === 'Escape') {
    if (isOpen.value) {
      e.preventDefault()
      closeMenu()
    }
    return
  }
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (!isOpen.value) openMenu()
    else moveHighlight(1)
    return
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (!isOpen.value) openMenu()
    else moveHighlight(-1)
    return
  }
  if (e.key === 'Enter' || e.key === ' ') {
    if (isOpen.value) {
      e.preventDefault()
      const opt = props.options[highlightedIndex.value]
      if (opt && !opt.disabled) selectOption(opt)
    } else if (e.key === ' ') {
      e.preventDefault()
      openMenu()
    }
  }
}

const handleClickOutside = (e) => {
  if (!isOpen.value) return
  if (triggerRef.value?.contains(e.target) || menuRef.value?.contains(e.target)) return
  closeMenu(true)
}

const handleViewportChange = (e) => {
  if (!isOpen.value) return
  if (e?.type === 'scroll' && menuRef.value?.contains(e.target)) return
  updatePosition()
}

watch(() => props.disabled, (val) => {
  if (val) closeMenu()
})

onBeforeUnmount(() => {
  detachListeners()
})
</script>

<template>
  <div class="relative w-full">
    <button
      ref="triggerRef"
      :id="id || undefined"
      type="button"
      role="combobox"
      :aria-label="ariaLabel || displayLabel"
      aria-haspopup="listbox"
      :aria-controls="selectId"
      :aria-activedescendant="isOpen && highlightedIndex >= 0 ? `${selectId}-${highlightedIndex}` : undefined"
      :aria-expanded="isOpen"
      :aria-invalid="error ? 'true' : undefined"
      :aria-describedby="ariaDescribedby || undefined"
      :disabled="disabled"
      @click="toggleMenu"
      @blur="handleTriggerBlur"
      @keydown="handleKeydown"
      class="w-full flex items-center justify-between gap-2 bg-obsidian-950 border px-3 py-2 text-left transition-colors focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
      :class="[
        mono ? 'font-mono' : '',
        error
          ? 'border-rose-500 focus:border-rose-400'
          : isOpen
            ? 'border-ivory/75'
            : 'border-ivory/20 hover:border-ivory/45 focus:border-ivory/70',
        triggerClass,
      ]"
    >
      <span class="truncate" :class="selectedOption ? 'text-ivory' : 'text-ivory/45'">
        {{ displayLabel }}
      </span>
      <ChevronDown
        class="w-4 h-4 text-ivory/55 flex-shrink-0 transition-transform duration-150"
        :class="{ 'rotate-180 text-brass-300': isOpen }"
      />
    </button>

    <Teleport to="body">
      <Transition :name="isUpward ? 'lux-popover-up' : 'lux-popover'">
        <div
          v-if="isOpen"
          ref="menuRef"
          :style="menuStyle"
          :id="selectId"
          role="listbox"
          class="z-[90] max-h-60 overflow-y-auto bg-obsidian-950 border border-ivory/25 shadow-2xl py-1"
          :class="mono ? 'font-mono' : ''"
        >
          <div v-if="options.length === 0" class="px-3 py-2 text-xs text-ivory/50 italic">
            {{ emptyText }}
          </div>
          <button
            v-for="(opt, idx) in options"
            :key="opt.value"
            type="button"
            :id="`${selectId}-${idx}`"
            role="option"
            :aria-selected="isSelected(opt.value)"
            :disabled="opt.disabled"
            @mouseenter="!opt.disabled && (highlightedIndex = idx)"
            @click="selectOption(opt)"
            class="w-full px-3 py-2 text-left text-xs flex items-center justify-between gap-2 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
            :class="isSelected(opt.value)
              ? 'bg-ivory/10 text-brass-300 font-semibold'
              : highlightedIndex === idx && !opt.disabled
                ? 'bg-ivory/5 text-ivory'
                : 'text-ivory/80 hover:bg-ivory/5'"
          >
            <span class="truncate">{{ opt.label }}</span>
            <Check v-if="isSelected(opt.value)" class="w-3.5 h-3.5 text-brass-300 flex-shrink-0" />
          </button>
        </div>
      </Transition>
    </Teleport>
  </div>
</template>
