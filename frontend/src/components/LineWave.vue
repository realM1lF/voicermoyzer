<script setup lang="ts">
import { onMounted, onUnmounted, ref, watch } from 'vue'

const props = defineProps<{
  original: number[]
  overlay: number[]
  progress: number
}>()

const canvas = ref<HTMLCanvasElement | null>(null)
let frame = 0

function draw() {
  const el = canvas.value
  if (!el) return
  const dpr = window.devicePixelRatio || 1
  const width = el.clientWidth
  const height = el.clientHeight
  if (el.width !== Math.floor(width * dpr) || el.height !== Math.floor(height * dpr)) {
    el.width = Math.floor(width * dpr)
    el.height = Math.floor(height * dpr)
  }
  const ctx = el.getContext('2d')
  if (!ctx) return
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  ctx.clearRect(0, 0, width, height)
  paint(ctx, props.original, width, height, '#8b8e96', 1)
  paint(ctx, props.overlay, width, height, '#de2030', 0.92)
  if (props.progress > 0) {
    const x = props.progress * width
    ctx.fillStyle = '#de2030'
    ctx.fillRect(x, 0, 2, height)
  }
}

function paint(
  ctx: CanvasRenderingContext2D,
  peaks: number[],
  width: number,
  height: number,
  color: string,
  alpha: number,
) {
  if (peaks.length === 0) return
  const mid = height / 2
  const gap = width / peaks.length
  ctx.fillStyle = color
  ctx.globalAlpha = alpha
  peaks.forEach((peak, i) => {
    const h = Math.max(3, Math.min(1, peak * 2.2) * (height - 8))
    ctx.fillRect(i * gap, mid - h / 2, Math.max(1, gap - 1), h)
  })
  ctx.globalAlpha = 1
}

onMounted(() => {
  const loop = () => {
    draw()
    frame = requestAnimationFrame(loop)
  }
  frame = requestAnimationFrame(loop)
  const ro = new ResizeObserver(() => draw())
  if (canvas.value) ro.observe(canvas.value)
  onUnmounted(() => ro.disconnect())
})

onUnmounted(() => cancelAnimationFrame(frame))
watch(() => [props.original, props.overlay, props.progress], draw)
</script>

<template>
  <canvas ref="canvas" class="wave" />
</template>
