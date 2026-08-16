<script setup lang="ts">
import { ref } from 'vue'
import { t } from '../i18n/ui'
import type { SepEngine } from '../types'

const props = defineProps<{
  busy?: boolean
  resumeName?: string
  sep: SepEngine
}>()

const emit = defineEmits<{
  file: [file: File, sep: SepEngine]
  resume: [sep: SepEngine]
  'update:sep': [sep: SepEngine]
}>()

const err = ref('')
const over = ref(false)

function take(file: File | undefined) {
  if (!file || props.busy) return
  if (!file.type.startsWith('video/') && !/\.(mp4|webm|mkv|mov|m4v)$/i.test(file.name)) {
    err.value = t('notVideo')
    return
  }
  err.value = ''
  emit('file', file, props.sep)
}

function onInput(event: Event) {
  const input = event.target as HTMLInputElement
  take(input.files?.[0])
}

function onDrop(event: DragEvent) {
  event.preventDefault()
  over.value = false
  take(event.dataTransfer?.files[0])
}
</script>

<template>
  <div class="booth" :aria-busy="busy">
    <div class="monitor">
      <label
        class="drop"
        :class="{ 'is-over': over, 'is-busy': busy }"
        @dragover.prevent="over = true"
        @dragleave="over = false"
        @drop="onDrop"
      >
        <input type="file" accept="video/*" hidden :disabled="busy" @change="onInput" />
        <div>
          <strong>{{ busy ? t('uploadBusy') : t('uploadPick') }}</strong>
          <span v-if="busy">{{ t('uploadBusyHint') }}</span>
          <span v-else>{{ t('uploadHint') }}</span>
        </div>
      </label>
    </div>
    <div class="dock">
      <div class="pick" role="radiogroup" :aria-label="t('sepGroup')">
        <button
          type="button"
          role="radio"
          :aria-checked="sep === 'cfs'"
          :class="{ on: sep === 'cfs' }"
          :disabled="busy"
          @click="$emit('update:sep', 'cfs')"
        >
          <strong>Cocktail Fork</strong>
          <span>{{ t('sepCfs') }}</span>
        </button>
        <button
          type="button"
          role="radio"
          :aria-checked="sep === 'bandit'"
          :class="{ on: sep === 'bandit' }"
          :disabled="busy"
          @click="$emit('update:sep', 'bandit')"
        >
          <strong>Bandit Plus</strong>
          <span>{{ t('sepBandit') }}</span>
        </button>
        <button
          type="button"
          role="radio"
          :aria-checked="sep === 'bandit2'"
          :class="{ on: sep === 'bandit2' }"
          :disabled="busy"
          @click="$emit('update:sep', 'bandit2')"
        >
          <strong>Bandit v2</strong>
          <span>{{ t('sepBandit2') }}</span>
        </button>
      </div>
      <div v-if="resumeName && !busy" class="transport">
        <span class="hint">{{ t('lastClip') }} {{ resumeName }}</span>
        <button class="clip-link" type="button" @click="$emit('resume', props.sep)">{{ t('resume') }}</button>
      </div>
    </div>
    <p v-if="err" class="err" role="alert"><b>{{ t('error') }}</b>{{ err }}</p>
  </div>
</template>
