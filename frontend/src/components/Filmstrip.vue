<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { t } from '../i18n/ui'
import { decodeAudio, peaksFromBuffer } from '../lib/peaks'
import { waitSeek } from '../lib/recorder'
import { rubberband } from '../lib/rubberband'
import { springTo, type SpringHandle } from '../lib/spring'
import type { Segment } from '../types'

const props = defineProps<{
  duration: number
  current: number
  inSec?: number
  outSec?: number
  segments?: Segment[]
  activeId?: string
  videoSrc?: string
  audioSrc?: string
}>()

const emit = defineEmits<{
  seek: [sec: number]
  'update:inSec': [sec: number]
  'update:outSec': [sec: number]
}>()

const lane = ref<HTMLElement | null>(null)
const dragging = ref<'seek' | 'in' | 'out' | null>(null)
const visual = ref<number | null>(null)
const frames = ref<string[]>([])
const peaks = ref<number[]>([])
const samples: { t: number; x: number }[] = []
let spring: SpringHandle | null = null
let loadGen = 0

function track(clientX: number) {
  samples.push({ t: performance.now(), x: clientX })
  if (samples.length > 5) samples.shift()
}

function releaseVelocity(): number {
  if (samples.length < 2 || !lane.value) return 0
  const first = samples[0]
  const last = samples[samples.length - 1]
  const dt = (last.t - first.t) / 1000
  if (dt <= 0) return 0
  return (last.x - first.x) / lane.value.getBoundingClientRect().width / dt
}

async function grabFrames(src: string, duration: number): Promise<string[]> {
  const video = document.createElement('video')
  video.muted = true
  video.playsInline = true
  video.preload = 'auto'
  video.src = src
  await new Promise<void>((resolve, reject) => {
    video.addEventListener('loadeddata', () => resolve(), { once: true })
    video.addEventListener('error', () => reject(new Error(t('videoUnreadable'))), { once: true })
  })
  const count = Math.min(24, Math.max(8, Math.round(duration) || 8))
  const canvas = document.createElement('canvas')
  canvas.width = 96
  canvas.height = 54
  const ctx = canvas.getContext('2d')
  if (!ctx) return []
  const out: string[] = []
  for (let i = 0; i < count; i += 1) {
    const at = Math.min(duration - 0.05, ((i + 0.5) / count) * duration)
    video.currentTime = Math.max(0, at)
    await waitSeek(video, at)
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height)
    out.push(canvas.toDataURL('image/jpeg', 0.62))
  }
  video.src = ''
  return out
}

async function loadMedia() {
  const gen = ++loadGen
  frames.value = []
  peaks.value = []
  if (props.audioSrc) {
    try {
      const buf = await decodeAudio(props.audioSrc)
      if (gen !== loadGen) return
      const end = props.duration > 0 ? Math.min(props.duration, buf.duration) : buf.duration
      peaks.value = peaksFromBuffer(buf, 0, end, 140)
    } catch {
      /* Welle optional */
    }
  }
  if (props.videoSrc && props.duration > 0) {
    try {
      const next = await grabFrames(props.videoSrc, props.duration)
      if (gen !== loadGen) return
      frames.value = next
    } catch {
      /* Frames optional */
    }
  }
}

onMounted(() => {
  void loadMedia()
})

watch(
  () => [props.videoSrc, props.audioSrc, props.duration],
  () => {
    void loadMedia()
  },
)

onUnmounted(() => {
  loadGen += 1
  spring?.stop()
})

const lanes = computed(() => {
  const ids: string[] = []
  for (const seg of props.segments ?? []) {
    const id = seg.speakerId ?? 'all'
    if (!ids.includes(id)) ids.push(id)
  }
  return ids.length ? ids : ['all']
})

function laneOf(speakerId?: string): number {
  const at = lanes.value.indexOf(speakerId ?? 'all')
  return at >= 0 ? at : 0
}

function laneStyle(speakerId?: string): Record<string, string> {
  const n = lanes.value.length
  if (n <= 1) return {}
  const i = laneOf(speakerId)
  return {
    top: `${(i / n) * 100}%`,
    height: `${100 / n}%`,
  }
}

function pct(sec: number): string {
  if (props.duration <= 0) return '0%'
  return `${(sec / props.duration) * 100}%`
}

function playLeft(): string {
  if (visual.value != null) return `${visual.value * 100}%`
  return pct(props.current)
}

function secFromX(clientX: number): { visual: number; seek: number } {
  const el = lane.value
  if (!el || props.duration <= 0) return { visual: 0, seek: 0 }
  const rect = el.getBoundingClientRect()
  const raw = (clientX - rect.left) / rect.width
  if (raw < 0) {
    return {
      visual: -rubberband(-raw * rect.width, rect.width) / rect.width,
      seek: 0,
    }
  }
  if (raw > 1) {
    return {
      visual: 1 + rubberband((raw - 1) * rect.width, rect.width) / rect.width,
      seek: props.duration,
    }
  }
  return { visual: raw, seek: raw * props.duration }
}

function apply(clientX: number) {
  track(clientX)
  const mapped = secFromX(clientX)
  visual.value = mapped.visual
  if (dragging.value === 'in') {
    const next = Math.min(mapped.seek, (props.outSec ?? props.duration) - 0.5)
    emit('update:inSec', Math.max(0, next))
    emit('seek', Math.max(0, next))
    return
  }
  if (dragging.value === 'out') {
    const next = Math.max(mapped.seek, (props.inSec ?? 0) + 0.5)
    emit('update:outSec', Math.min(props.duration, next))
    emit('seek', Math.min(props.duration, next))
    return
  }
  emit('seek', mapped.seek)
}

function grab(event: PointerEvent, which: 'seek' | 'in' | 'out') {
  const el = lane.value
  if (!el) return
  spring?.stop()
  spring = null
  samples.length = 0
  el.setPointerCapture(event.pointerId)
  dragging.value = which
  apply(event.clientX)
}

function onDown(event: PointerEvent) {
  grab(event, 'seek')
}

function onHandle(which: 'in' | 'out', event: PointerEvent) {
  event.stopPropagation()
  grab(event, which)
}

function onMove(event: PointerEvent) {
  if (!dragging.value) return
  apply(event.clientX)
}

function onUp() {
  dragging.value = null
  const now = visual.value
  if (now == null || (now >= 0 && now <= 1)) {
    visual.value = null
    return
  }
  const target = now < 0 ? 0 : 1
  spring?.stop()
  spring = springTo(
    now,
    target,
    (value) => {
      visual.value = value
    },
    {
      velocity: releaseVelocity(),
      response: 0.3,
      damping: 1,
      onSettle: () => {
        visual.value = null
        spring = null
      },
    },
  )
}

function barHeight(peak: number): string {
  return `${Math.max(8, Math.min(100, peak * 140))}%`
}
</script>

<template>
  <div
    ref="lane"
    class="meter"
    :class="{ lanes: lanes.length > 1, rich: frames.length > 0 || peaks.length > 0 }"
    @pointerdown="onDown"
    @pointermove="onMove"
    @pointerup="onUp"
    @pointercancel="onUp"
  >
    <div v-if="frames.length" class="meter-film" aria-hidden="true">
      <img v-for="(src, i) in frames" :key="i" :src="src" alt="" />
    </div>
    <div v-if="peaks.length" class="meter-wave" aria-hidden="true">
      <i v-for="(peak, i) in peaks" :key="i" :style="{ height: barHeight(peak) }" />
    </div>
    <div
      v-if="inSec != null && outSec != null"
      class="meter-sel"
      :style="{ left: pct(inSec), width: pct(outSec - inSec) }"
    />
    <div
      v-for="seg in segments ?? []"
      :key="seg.id"
      class="meter-seg"
      :class="[`spk-${laneOf(seg.speakerId) % 4}`, { done: seg.hasTake, active: seg.id === activeId }]"
      :style="{ left: pct(seg.start), width: pct(seg.end - seg.start), ...laneStyle(seg.speakerId) }"
    />
    <button
      v-if="inSec != null"
      type="button"
      class="meter-handle"
      :style="{ left: pct(inSec) }"
      aria-label="Start"
      @pointerdown="onHandle('in', $event)"
    />
    <button
      v-if="outSec != null"
      type="button"
      class="meter-handle"
      :style="{ left: pct(outSec) }"
      aria-label="Ende"
      @pointerdown="onHandle('out', $event)"
    />
    <div class="meter-play" :style="{ left: playLeft() }" />
  </div>
</template>
