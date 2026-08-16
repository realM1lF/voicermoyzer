<script setup lang="ts">
import { t } from '../i18n/ui'
import PlayButton from './PlayButton.vue'
import RecButton from './RecButton.vue'

withDefaults(
  defineProps<{
    playing?: boolean
    recording?: boolean
    canPrev?: boolean
    canNext?: boolean
    canRec?: boolean
    busy?: boolean
    skipLabel?: string
    clipLabel?: string
  }>(),
  { canRec: true },
)

defineEmits<{
  play: []
  prev: []
  next: []
  rec: []
  skip: []
  clip: []
}>()
</script>

<template>
  <div class="transport">
    <div class="transport-group">
      <button
        class="hit"
        type="button"
        :disabled="!canPrev || busy"
        :aria-label="t('prevLine')"
        @click="$emit('prev')"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M11.8 3.2 5.2 9l6.6 5.8V3.2z" fill="currentColor" />
        </svg>
      </button>
      <PlayButton :playing="playing" :disabled="busy && !playing" @click="$emit('play')" />
      <button
        class="hit"
        type="button"
        :disabled="!canNext || busy"
        :aria-label="t('nextLine')"
        @click="$emit('next')"
      >
        <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
          <path d="M6.2 3.2v11.6L12.8 9 6.2 3.2z" fill="currentColor" />
        </svg>
      </button>
    </div>
    <RecButton v-if="canRec" :on="recording" :disabled="busy && !recording" @click="$emit('rec')" />
    <div class="transport-group">
      <button v-if="skipLabel" class="skip" type="button" :disabled="busy" @click="$emit('skip')">
        {{ skipLabel }}
      </button>
      <button v-if="clipLabel" class="clip-link" type="button" :disabled="busy" @click="$emit('clip')">
        {{ clipLabel }}
      </button>
    </div>
  </div>
</template>
