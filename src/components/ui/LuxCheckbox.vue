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
      class="w-4 h-4 border flex items-center justify-center flex-shrink-0 transition-colors duration-150"
      :class="modelValue
        ? 'bg-ivory/90 border-ivory/90 text-obsidian-950'
        : 'bg-obsidian-950 border-ivory/30 text-transparent group-hover:border-ivory/65 group-focus-visible:border-ivory'"
    >
      <Check
        class="w-3 h-3 transition-transform duration-150"
        :class="modelValue ? 'scale-100 opacity-100' : 'scale-75 opacity-0'"
        :stroke-width="3"
      />
    </span>
    <span v-if="label" class="text-xs text-ivory/90 group-hover:text-ivory transition-colors">
      {{ label }}
    </span>
  </button>
</template>
