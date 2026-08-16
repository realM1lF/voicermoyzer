<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { t, tf } from '../i18n/ui'
import { timecode } from '../lib/timecode'
import type { Project } from '../types'

const props = defineProps<{
  project: Project
}>()

defineEmits<{
  retry: []
}>()

const elapsed = ref(0)
let origin = Date.now()
let timer: number | null = null

const title = computed(() => {
  if (props.project.status === 'error') return t('analyzeFail')
  if (props.project.phase === 'separating') return t('analyzeSep')
  if (props.project.phase === 'speakers') return t('analyzeSpeakers')
  return t('analyzeListen')
})

const detail = computed(() => {
  if (props.project.status === 'error') return props.project.error ?? ''
  if (props.project.phase === 'separating') {
    const engine =
      props.project.sep === 'bandit2' ? 'Bandit v2' : props.project.sep === 'bandit' ? 'Bandit Plus' : 'Cocktail Fork'
    return tf('analyzeSepDetail', { engine, time: timecode(elapsed.value) })
  }
  if (props.project.phase === 'speakers') {
    return tf('analyzeSpeakersDetail', { time: timecode(elapsed.value) })
  }
  return tf('analyzeListenDetail', { time: timecode(elapsed.value) })
})

function arm() {
  origin = Date.now()
  elapsed.value = 0
  if (timer != null) window.clearInterval(timer)
  timer = window.setInterval(() => {
    elapsed.value = (Date.now() - origin) / 1000
  }, 100)
}

onMounted(() => {
  if (props.project.status === 'analyzing') arm()
})

watch(
  () => props.project.phase,
  () => {
    if (props.project.status === 'analyzing') arm()
  },
)

onUnmounted(() => {
  if (timer != null) window.clearInterval(timer)
})
</script>

<template>
  <div class="booth" :aria-busy="project.status === 'analyzing'">
    <div class="monitor">
      <div class="face">
        <div>
          <strong>{{ title }}</strong>
          <span>{{ detail }}</span>
        </div>
      </div>
    </div>
    <div class="dock">
      <div v-if="project.status === 'error'" class="transport">
        <span class="hint">{{ t('tryAgain') }}</span>
        <button class="clip-link" type="button" @click="$emit('retry')">{{ t('again') }}</button>
      </div>
      <p v-else class="status" role="status">
        {{ t('analyzeWait') }}
      </p>
    </div>
  </div>
</template>
