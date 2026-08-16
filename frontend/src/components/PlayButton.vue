<script setup lang="ts">
import { t } from '../i18n/ui'
import { usePress } from '../lib/usePress'

defineProps<{
  playing?: boolean
  disabled?: boolean
  label?: string
}>()

const emit = defineEmits<{
  click: []
}>()

const { scale, down, up } = usePress(() => emit('click'))
</script>

<template>
  <button
    class="hit"
    type="button"
    :disabled="disabled"
    :aria-label="label ?? (playing ? t('pause') : t('play'))"
    :style="{ transform: `scale(${scale})` }"
    @pointerdown="down"
    @pointerup="up"
    @pointercancel="up"
    @pointerleave="up"
  >
    <svg v-if="playing" width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <rect x="3" y="2" width="4" height="14" fill="currentColor" />
      <rect x="11" y="2" width="4" height="14" fill="currentColor" />
    </svg>
    <svg v-else width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      <path d="M4 2.2v13.6L15.4 9 4 2.2z" fill="currentColor" />
    </svg>
  </button>
</template>
