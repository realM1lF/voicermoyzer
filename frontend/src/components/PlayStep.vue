<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { audioUrl, downloadExport, videoUrl } from '../api'
import { t } from '../i18n/ui'
import { mixerBeds, mixerSpeakers, mixerTakes } from '../lib/mixProject'
import { attachMixer, clampMixGain, type MixerHandle } from '../lib/mixer'
import { timecode } from '../lib/timecode'
import type { Project } from '../types'
import Filmstrip from './Filmstrip.vue'
import Transport from './Transport.vue'

const props = defineProps<{
  project: Project
}>()

const emit = defineEmits<{
  back: []
}>()

const video = ref<HTMLVideoElement | null>(null)
const current = ref(0)
const playing = ref(false)
const ready = ref(false)
const exporting = ref(false)
const err = ref('')
const bedGain = ref(1)
const voiceGain = ref(1)
let mixer: MixerHandle | null = null
let detach: (() => void) | null = null

const bedPct = computed(() => Math.round(bedGain.value * 100))
const voicePct = computed(() => Math.round(voiceGain.value * 100))

const trimmed = computed(() => Math.max(0, props.project.outSec - props.project.inSec))

onMounted(async () => {
  const el = video.value
  if (!el) return
  el.muted = true
  el.volume = 0
  el.addEventListener('timeupdate', () => {
    current.value = el.currentTime
  })
  el.addEventListener('play', () => {
    playing.value = true
  })
  el.addEventListener('pause', () => {
    playing.value = false
  })
  if (!props.project.stems) {
    err.value = t('stemsMissing')
    return
  }
  try {
    mixer = await attachMixer(el, {
      bedsUrl: mixerBeds(props.project),
      speakers: mixerSpeakers(props.project),
      takes: mixerTakes(props.project),
      keepOriginal: false,
    })
    mixer.setBedGain(bedGain.value)
    mixer.setVoiceGain(voiceGain.value)
    detach = mixer.detach
    ready.value = true
  } catch (error) {
    err.value = error instanceof Error ? error.message : t('mixFailed')
  }
})

onUnmounted(() => {
  detach?.()
  mixer = null
})

function setBed(event: Event) {
  const next = clampMixGain(Number((event.target as HTMLInputElement).value) / 100)
  bedGain.value = next
  mixer?.setBedGain(next)
}

function setVoice(event: Event) {
  const next = clampMixGain(Number((event.target as HTMLInputElement).value) / 100)
  voiceGain.value = next
  mixer?.setVoiceGain(next)
}

function seek(sec: number) {
  if (video.value) video.value.currentTime = sec
}

function jump(dir: number) {
  const lines = props.project.segments
  if (!lines.length) return
  const t = current.value
  if (dir < 0) {
    const prev = [...lines].reverse().find((line) => line.start < t - 0.15)
    seek(prev?.start ?? 0)
    return
  }
  const next = lines.find((line) => line.start > t + 0.15)
  seek(next?.start ?? trimmed.value)
}

async function toggle() {
  const el = video.value
  if (!el || !ready.value) return
  if (el.paused) await el.play()
  else el.pause()
}

async function saveClip() {
  if (!ready.value || exporting.value) return
  exporting.value = true
  err.value = ''
  try {
    await downloadExport(props.project.id, props.project.name, {
      bedGain: bedGain.value,
      voiceGain: voiceGain.value,
    })
  } catch (error) {
    err.value = error instanceof Error ? error.message : t('exportFailed')
  } finally {
    exporting.value = false
  }
}
</script>

<template>
  <div class="booth" :aria-busy="!ready && !err">
    <div class="monitor">
      <div class="screen">
        <video ref="video" muted :src="videoUrl(project.id, 'trimmed')" preload="auto" />
        <div v-if="!ready && !err" class="face">
          <div>
            <strong>{{ t('mixBusy') }}</strong>
            <span>{{ t('mixBusyHint') }}</span>
          </div>
        </div>
      </div>
    </div>
    <div class="dock">
      <div class="dock-meta">
        <span class="time">{{ timecode(current) }}</span>
        <span class="hint">{{
          exporting ? t('exportBusy') : ready ? t('mixReady') : t('mixWait')
        }}</span>
      </div>
      <Filmstrip
        :duration="trimmed"
        :current="current"
        :segments="project.segments"
        :video-src="videoUrl(project.id, 'trimmed')"
        :audio-src="audioUrl(project.id)"
        @seek="seek"
      />
      <div v-if="ready" class="faders">
        <label class="fader">
          <span>{{ t('mixBed') }}</span>
          <input
            type="range"
            min="0"
            max="200"
            step="1"
            :value="bedPct"
            :disabled="exporting"
            :aria-valuetext="`${bedPct}`"
            @input="setBed"
          />
          <b>{{ bedPct }}</b>
        </label>
        <label class="fader">
          <span>{{ t('mixVoice') }}</span>
          <input
            type="range"
            min="0"
            max="200"
            step="1"
            :value="voicePct"
            :disabled="exporting"
            :aria-valuetext="`${voicePct}`"
            @input="setVoice"
          />
          <b>{{ voicePct }}</b>
        </label>
      </div>
      <Transport
        :playing="playing"
        :can-prev="true"
        :can-next="true"
        :can-rec="false"
        :busy="!ready || exporting"
        :skip-label="t('booth')"
        :clip-label="exporting ? t('exportBusy') : t('getVideo')"
        @play="toggle"
        @prev="jump(-1)"
        @next="jump(1)"
        @skip="emit('back')"
        @clip="saveClip"
      />
      <p v-if="err" class="err" role="alert"><b>{{ t('error') }}</b>{{ err }}</p>
    </div>
  </div>
</template>
