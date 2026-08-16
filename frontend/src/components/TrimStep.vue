<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { audioUrl, videoUrl } from '../api'
import { t } from '../i18n/ui'
import { timecode } from '../lib/timecode'
import type { Project } from '../types'
import Filmstrip from './Filmstrip.vue'
import PlayButton from './PlayButton.vue'

const props = defineProps<{
  project: Project
  busy?: boolean
}>()

const emit = defineEmits<{
  confirm: [inSec: number, outSec: number]
}>()

const video = ref<HTMLVideoElement | null>(null)
const current = ref(0)
const playing = ref(false)
const inSec = ref(props.project.inSec)
const outSec = ref(props.project.outSec)

onMounted(() => {
  const el = video.value
  if (!el) return
  el.addEventListener('timeupdate', () => {
    current.value = el.currentTime
  })
  el.addEventListener('play', () => {
    playing.value = true
  })
  el.addEventListener('pause', () => {
    playing.value = false
  })
})

function seek(sec: number) {
  if (video.value) video.value.currentTime = sec
}

async function toggle() {
  const el = video.value
  if (!el || props.busy) return
  if (el.paused) await el.play()
  else el.pause()
}

function confirm() {
  if (props.busy) return
  emit('confirm', inSec.value, outSec.value)
}
</script>

<template>
  <div class="booth" :aria-busy="busy">
    <div class="monitor">
      <div class="screen">
        <video ref="video" :src="videoUrl(project.id, 'source')" preload="metadata" />
        <div v-if="busy" class="face">
          <div>
            <strong>{{ t('trimBusy') }}</strong>
            <span>{{ t('trimBusyHint') }}</span>
          </div>
        </div>
      </div>
    </div>
    <div class="dock">
      <div class="dock-meta">
        <span class="time">{{ timecode(current) }} {{ t('onPicture') }}</span>
        <span class="hint">{{ timecode(inSec) }}–{{ timecode(outSec) }} · {{ timecode(outSec - inSec) }}</span>
      </div>
      <Filmstrip
        :duration="project.duration"
        :current="current"
        :in-sec="inSec"
        :out-sec="outSec"
        :video-src="videoUrl(project.id, 'source')"
        :audio-src="audioUrl(project.id)"
        @seek="seek"
        @update:in-sec="inSec = $event"
        @update:out-sec="outSec = $event"
      />
      <div class="transport">
        <div class="transport-group">
          <PlayButton :playing="playing" :disabled="busy" @click="toggle" />
        </div>
        <button class="clip-link" type="button" :disabled="busy" @click="confirm">
          {{ busy ? t('trimGoBusy') : t('next') }}
        </button>
      </div>
    </div>
  </div>
</template>
