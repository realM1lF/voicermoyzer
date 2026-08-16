<script setup lang="ts">
import { t } from '../i18n/ui'
import { usePress } from '../lib/usePress'

defineProps<{
  on?: boolean
  disabled?: boolean
}>()

const emit = defineEmits<{
  click: []
}>()

const { scale, down, up } = usePress(() => emit('click'))
</script>

<template>
  <button
    class="rec-btn"
    :class="{ 'is-on': on }"
    type="button"
    :disabled="disabled"
    :aria-label="on ? t('recCancel') : t('recStart')"
    :style="{ transform: `scale(${scale})` }"
    @pointerdown="down"
    @pointerup="up"
    @pointercancel="up"
    @pointerleave="up"
  >
    <span class="rec-core" />
  </button>
</template>
