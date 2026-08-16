<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import type { Project, Segment } from '../types'
import { audioUrl, skipSegment, takeUrl, uploadTake, videoUrl } from '../api'
import { tick } from '../lib/haptic'
import { mixerBeds, mixerSpeakers, mixerTakes, speakerIndex } from '../lib/mixProject'
import { attachMixer, type MixerHandle } from '../lib/mixer'
import { decodeAudio, peaksFromBlob, peaksFromBuffer } from '../lib/peaks'
import { recordOverLine, waitSeek } from '../lib/recorder'
import { timecode } from '../lib/timecode'
import { t, tf } from '../i18n/ui'
import Cue from './Cue.vue'
import Filmstrip from './Filmstrip.vue'
import LineWave from './LineWave.vue'
import Transport from './Transport.vue'

const props = defineProps<{
  project: Project
}>()

const emit = defineEmits<{
  update: [project: Project]
  play: []
  recording: [on: boolean]
}>()

type Phase = 'idle' | 'preview' | 'rec' | 'save'

const LINE_KEY = `voicermoyzer.line.${props.project.id}`

const video = ref<HTMLVideoElement | null>(null)
const index = ref(0)
const phase = ref<Phase>('idle')
const err = ref('')
const note = ref('')
const original = ref<number[]>([])
const overlay = ref<number[]>([])
const recProgress = ref(0)
const playhead = ref(0)
const takes = ref<Record<string, number[]>>({})
let clip: AudioBuffer | null = null
let abort: AbortController | null = null
let noteTimer: number | null = null
let mixer: MixerHandle | null = null

const segments = computed(() => props.project.segments)
const seg = computed<Segment | undefined>(() => segments.value[index.value])
const last = computed(() => index.value >= segments.value.length - 1)
const done = computed(() => segments.value.filter((s) => s.hasTake || s.skipped).length)
const busy = computed(() => phase.value === 'rec' || phase.value === 'save')
const trimmed = computed(() => Math.max(0, props.project.outSec - props.project.inSec))
const playing = computed(() => phase.value === 'preview')
const recording = computed(() => phase.value === 'rec')

const progress = computed(() => {
  const line = seg.value
  if (!line) return 0
  const span = Math.max(0.05, line.end - line.start)
  if (phase.value === 'rec' || phase.value === 'save') return recProgress.value
  if (phase.value === 'preview') {
    return Math.min(1, Math.max(0, (playhead.value - line.start) / span))
  }
  return line.hasTake || takes.value[line.id] ? 1 : 0
})

const hint = computed(() => {
  if (phase.value === 'preview') return t('hintPreview')
  if (phase.value === 'rec') return t('hintRec')
  if (phase.value === 'save') return t('hintSave')
  if (note.value) return note.value
  if (seg.value?.hasTake) return t('hintHasTake')
  return t('hintIdle')
})

function paintLine() {
  const line = seg.value
  if (!line || !clip) {
    original.value = []
    overlay.value = takes.value[line?.id ?? ''] ?? []
    return
  }
  original.value = peaksFromBuffer(clip, line.start, line.end)
  overlay.value = takes.value[line.id] ?? []
  recProgress.value = 0
}

function say(text: string) {
  note.value = text
  if (noteTimer != null) window.clearTimeout(noteTimer)
  noteTimer = window.setTimeout(() => {
    note.value = ''
    noteTimer = null
  }, 1400)
}

function stopPreview() {
  const el = video.value
  if (el) el.pause()
  mixer?.stopTakes()
  if (phase.value === 'preview') phase.value = 'idle'
}

onMounted(async () => {
  const saved = Number(localStorage.getItem(LINE_KEY))
  if (Number.isFinite(saved) && saved >= 0 && saved < segments.value.length) {
    index.value = saved
  }
  const el = video.value
  if (!el) return
  el.muted = true
  el.volume = 0
  el.addEventListener('timeupdate', () => {
    playhead.value = el.currentTime
    const line = seg.value
    if (phase.value === 'preview' && line && el.currentTime >= line.end) {
      el.pause()
      mixer?.stopTakes()
      el.currentTime = line.start
      phase.value = 'idle'
    }
  })
  try {
    clip = await decodeAudio(audioUrl(props.project.id))
    paintLine()
  } catch {
    err.value = t('audioMissing')
  }
  if (!props.project.stems) {
    err.value = t('stemsMissing')
  } else {
    try {
      mixer = await attachMixer(el, {
        bedsUrl: mixerBeds(props.project),
        speakers: mixerSpeakers(props.project),
        takes: mixerTakes(props.project),
      })
    } catch {
      err.value = t('mixerMissing')
    }
  }
  const line = seg.value
  if (line) el.currentTime = line.start
})

onUnmounted(() => {
  abort?.abort()
  if (noteTimer != null) window.clearTimeout(noteTimer)
  mixer?.detach()
  emit('recording', false)
})

watch(index, (next) => {
  localStorage.setItem(LINE_KEY, String(next))
  stopPreview()
  paintLine()
  const el = video.value
  const line = seg.value
  if (el && line) el.currentTime = line.start
})

function jump(next: number) {
  if (busy.value) return
  index.value = Math.min(segments.value.length - 1, Math.max(0, next))
}

function onSeek(sec: number) {
  if (busy.value) return
  stopPreview()
  const lines = segments.value
  const hit = lines.findIndex((line) => sec >= line.start && sec < line.end)
  if (hit >= 0) {
    jump(hit)
    return
  }
  let best = 0
  let dist = Number.POSITIVE_INFINITY
  lines.forEach((line, i) => {
    const gap = Math.min(Math.abs(sec - line.start), Math.abs(sec - line.end))
    if (gap < dist) {
      dist = gap
      best = i
    }
  })
  jump(best)
}

async function preview() {
  const el = video.value
  const line = seg.value
  if (!el || !line || busy.value) return
  if (phase.value === 'preview') {
    stopPreview()
    el.currentTime = line.start
    return
  }
  err.value = props.project.stems ? '' : err.value
  mixer?.setMode('mix')
  el.currentTime = line.start
  await waitSeek(el, line.start)
  phase.value = 'preview'
  playhead.value = line.start
  try {
    await el.play()
  } catch (error) {
    phase.value = 'idle'
    err.value = error instanceof Error ? error.message : t('playFailed')
  }
}

async function record() {
  const el = video.value
  const line = seg.value
  if (!el || !line) return
  if (phase.value === 'rec') {
    abort?.abort()
    return
  }
  if (busy.value) return
  stopPreview()
  abort = new AbortController()
  const signal = abort.signal
  phase.value = 'rec'
  err.value = ''
  overlay.value = []
  recProgress.value = 0
  mixer?.setMode('record')
  emit('recording', true)
  tick(16)
  try {
    const live: number[] = []
    const blob = await recordOverLine(
      el,
      line.start,
      line.end,
      (ratio, level) => {
        recProgress.value = ratio
        const bin = Math.min(159, Math.floor(ratio * 160))
        live[bin] = Math.max(live[bin] ?? 0, level * 3)
        overlay.value = live.slice()
      },
      signal,
    )
    phase.value = 'save'
    emit('recording', false)
    const peaks = await peaksFromBlob(blob)
    takes.value = { ...takes.value, [line.id]: peaks }
    overlay.value = peaks
    recProgress.value = 1
    const next = await uploadTake(props.project.id, line.id, blob)
    const updated = next.segments.find((item) => item.id === line.id)
    await mixer?.addTake({
      id: line.id,
      start: line.start,
      end: line.end,
      url: takeUrl(props.project.id, line.id, Date.now()),
      gain: updated?.takeGain ?? 1,
      speakerId: line.speakerId ?? 'all',
      bands: updated?.takeBands,
    })
    mixer?.setMode('mix')
    emit('update', next)
    tick(10)
    phase.value = 'idle'
    abort = null
    await preview()
    say(t('takeSaved'))
  } catch (error) {
    emit('recording', false)
    mixer?.setMode('mix')
    const aborted = error instanceof DOMException && error.name === 'AbortError'
    overlay.value = takes.value[line.id] ?? []
    recProgress.value = 0
    if (!aborted) {
      err.value = error instanceof Error ? error.message : t('recFailed')
    }
    if (el && line) el.currentTime = line.start
  } finally {
    if (phase.value === 'rec' || phase.value === 'save') phase.value = 'idle'
    abort = null
  }
}

async function skip() {
  const line = seg.value
  if (!line || busy.value) return
  stopPreview()
  phase.value = 'save'
  try {
    const next = await skipSegment(props.project.id, line.id, !line.skipped)
    emit('update', next)
    say(line.skipped ? t('lineOpen') : t('lineSkipped'))
    phase.value = 'idle'
    if (!line.skipped && !last.value) index.value += 1
  } finally {
    phase.value = 'idle'
  }
}

function nextLine() {
  if (busy.value) return
  stopPreview()
  if (last.value) {
    emit('play')
    return
  }
  jump(index.value + 1)
}

function onKey(event: KeyboardEvent) {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) return
  if (event.code !== 'Space') return
  event.preventDefault()
  void preview()
}

onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <div class="booth" :aria-busy="busy">
    <div class="monitor">
      <div class="screen">
        <video ref="video" muted :src="videoUrl(project.id, 'trimmed')" preload="auto" />
        <Cue
          v-if="seg"
          :index="index + 1"
          :total="segments.length"
          :stamp="`${timecode(seg.start)}–${timecode(seg.end)}`"
          :text="seg.text || t('cueFallback')"
          :speaker="speakerIndex(project, seg.speakerId)"
        />
      </div>
    </div>
    <div class="dock">
      <div class="dock-meta">
        <span class="time">{{ tf('doneCount', { n: String(done) }) }}</span>
        <span class="hint">{{ hint }}</span>
      </div>
      <Filmstrip
        :duration="trimmed"
        :current="playhead"
        :segments="segments"
        :active-id="seg?.id"
        :video-src="videoUrl(project.id, 'trimmed')"
        :audio-src="audioUrl(project.id)"
        @seek="onSeek"
      />
      <LineWave :original="original" :overlay="overlay" :progress="progress" />
      <Transport
        :playing="playing"
        :recording="recording"
        :can-prev="index > 0"
        :can-next="!last"
        :busy="busy"
        :skip-label="seg?.skipped ? t('speakAnyway') : t('skip')"
        :clip-label="last ? t('clip') : undefined"
        @play="preview"
        @prev="jump(index - 1)"
        @next="nextLine"
        @rec="record"
        @skip="skip"
        @clip="emit('play')"
      />
      <p v-if="err" class="err" role="alert"><b>{{ t('error') }}</b>{{ err }}</p>
    </div>
  </div>
</template>
