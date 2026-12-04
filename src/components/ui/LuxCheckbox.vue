<script setup>
import { Check } from 'lucide-vue-next'

const props = defineProps({
  modelValue: {
    type: Boolean,
    default: false,
  },
  label: {
    type: String,
    default: '',
  },
  disabled: {
    type: Boolean,
    default: false,
  },
})

const emit = defineEmits(['update:modelValue'])

const toggle = () => {
  if (props.disabled) return
  emit('update:modelValue', !props.modelValue)
}
</script>

<template>
  <button
    type="button"
    role="checkbox"
    :aria-checked="modelValue"
    :disabled="disabled"
    @click="toggle"
    class="group inline-flex items-center gap-2.5 text-left select-none focus:outline-none disabled:opacity-50 disabled:cursor-not-allowed"
  >
    <span
      class="w-4 h-4 rounded border flex items-center justify-center flex-shrink-0 transition-all"
      :class="modelValue
        ? 'bg-brass-400 border-brass-400 text-obsidian-950 shadow-sm shadow-brass-400/20'
        : 'bg-obsidian-950 border-brass-400/40 text-transparent group-hover:border-brass-400/70 group-focus-visible:border-brass-400'"
    >
      <Check v-if="modelValue" class="w-3 h-3" :stroke-width="3" />
    </span>
    <span v-if="label" class="text-xs text-ivory group-hover:text-brass-200 transition-colors">
      {{ label }}
    </span>
  </button>
</template>
