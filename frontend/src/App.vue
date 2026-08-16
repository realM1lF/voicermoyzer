<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { createProject, getProject, startAnalyze, trimProject } from './api'
import AnalyzeStep from './components/AnalyzeStep.vue'
import BoothStep from './components/BoothStep.vue'
import LangSwitch from './components/LangSwitch.vue'
import LegalPage from './components/LegalPage.vue'
import PlayStep from './components/PlayStep.vue'
import SeoArticle from './components/SeoArticle.vue'
import SiteFooter from './components/SiteFooter.vue'
import StepsBar from './components/StepsBar.vue'
import TrimStep from './components/TrimStep.vue'
import UploadStep from './components/UploadStep.vue'
import { isLegal, locale, navigate, pathFor, screen, syncFromLocation } from './i18n/locale'
import { t } from './i18n/ui'
import { legalPages } from './legal/copy'
import { seoPages } from './seo/content'
import { applyLegalHead, applySeoHead, applyStudioHead } from './seo/head'
import { readLast, writeLast } from './lib/session'
import type { Project, SepEngine } from './types'

type Step = 'upload' | 'trim' | 'analyze' | 'booth' | 'play'

const legalId = computed(() => (isLegal(screen.value) ? screen.value : null))

const STEPS = computed(() => [
  { id: 'trim' as const, label: t('stepTrim') },
  { id: 'analyze' as const, label: t('stepAnalyze') },
  { id: 'booth' as const, label: t('stepBooth') },
  { id: 'play' as const, label: t('stepPlay') },
])

const project = ref<Project | null>(null)
const step = ref<Step>('upload')
const err = ref('')
const uploading = ref(false)
const trimming = ref(false)
const lastName = ref(readLast()?.name ?? '')
const sep = ref<SepEngine>('cfs')
let poll: number | null = null

function go(next: Step) {
  step.value = next
}

function remember(next: Project) {
  project.value = next
  writeLast(next.id, next.name)
  lastName.value = next.name
}

function openProject(next: Project) {
  if (next.sep === 'cfs' || next.sep === 'bandit' || next.sep === 'bandit2') sep.value = next.sep
  remember(next)
  if (next.status === 'ready' && (!next.stems || !next.speakers?.length)) {
    void startAnalyze(next.id, sep.value).then((fresh) => {
      remember(fresh)
      go('analyze')
      watchAnalyze()
    })
    return
  }
  if (next.status === 'ready') go('booth')
  else if (next.status === 'analyzing') {
    go('analyze')
    watchAnalyze()
  } else if (next.status === 'error') go('analyze')
  else go('trim')
}

function stopPoll() {
  if (poll != null) {
    window.clearInterval(poll)
    poll = null
  }
}

function watchAnalyze() {
  stopPoll()
  poll = window.setInterval(async () => {
    if (!project.value) return
    const next = await getProject(project.value.id)
    remember(next)
    if (next.status === 'ready') {
      stopPoll()
      go('booth')
    }
    if (next.status === 'error') stopPoll()
  }, 1200)
}

function applyHead() {
  if (screen.value === 'studio') applyStudioHead(locale.value)
  else if (isLegal(screen.value)) applyLegalHead(legalPages[locale.value][screen.value], locale.value)
  else applySeoHead(seoPages[locale.value])
}

function leaveStudio() {
  stopPoll()
  project.value = null
  err.value = ''
  go('upload')
  lastName.value = readLast()?.name ?? ''
}

async function restoreStudio() {
  const fromUrl = new URLSearchParams(location.search).get('p')
  const last = fromUrl ? { id: fromUrl, name: '' } : readLast()
  if (!last) {
    navigate('home', { replace: true })
    applyHead()
    return
  }
  try {
    openProject(await getProject(last.id))
  } catch {
    if (!fromUrl) lastName.value = ''
    navigate('home', { replace: true })
    applyHead()
  }
}

function onPop() {
  syncFromLocation()
  applyHead()
  if (screen.value === 'studio') void restoreStudio()
  else leaveStudio()
}

onMounted(async () => {
  syncFromLocation()
  window.addEventListener('popstate', onPop)
  const fromUrl = new URLSearchParams(location.search).get('p')
  if (screen.value === 'home' && fromUrl) {
    navigate('studio', { replace: true })
  }
  applyHead()
  if (screen.value === 'studio') await restoreStudio()
})

onUnmounted(() => {
  window.removeEventListener('popstate', onPop)
  stopPoll()
})

async function onFile(file: File, nextSep: SepEngine) {
  err.value = ''
  uploading.value = true
  sep.value = nextSep
  try {
    remember(await createProject(file, nextSep))
    navigate('studio')
    applyHead()
    go('trim')
  } catch (error) {
    err.value = error instanceof Error ? error.message : t('uploadFailed')
  } finally {
    uploading.value = false
  }
}

async function resumeLast(nextSep: SepEngine) {
  const last = readLast()
  if (!last) return
  err.value = ''
  sep.value = nextSep
  try {
    const next = await getProject(last.id)
    if (next.status !== 'uploaded' && (next.sep !== nextSep || next.status === 'error')) {
      remember(next)
      remember(await startAnalyze(next.id, nextSep))
      navigate('studio')
      applyHead()
      go('analyze')
      watchAnalyze()
      return
    }
    navigate('studio')
    applyHead()
    openProject(next)
  } catch (error) {
    lastName.value = ''
    err.value = error instanceof Error ? error.message : t('projectMissing')
  }
}

function fresh() {
  leaveStudio()
  navigate('home')
  applyHead()
}

function reloadHome(event: MouseEvent) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  if (screen.value === 'home') location.reload()
  else location.assign(pathFor(locale.value, 'home'))
}

async function onTrim(inSec: number, outSec: number) {
  if (!project.value || trimming.value) return
  err.value = ''
  trimming.value = true
  try {
    remember(await trimProject(project.value.id, inSec, outSec))
    remember(await startAnalyze(project.value.id, sep.value))
    go('analyze')
    watchAnalyze()
  } catch (error) {
    err.value = error instanceof Error ? error.message : t('trimFailed')
  } finally {
    trimming.value = false
  }
}

function onUpdate(next: Project) {
  remember(next)
}

async function retryAnalyze() {
  if (!project.value) return
  err.value = ''
  remember(await startAnalyze(project.value.id, sep.value))
  go('analyze')
  watchAnalyze()
}
</script>

<template>
  <div class="app-shell">
    <header class="masthead">
      <div>
        <a class="wordmark" :href="pathFor(locale, 'home')" @click="reloadHome">
          Voicermoyzer<i class="led" aria-hidden="true"></i>
        </a>
        <p>{{ t('tagline') }}</p>
      </div>
      <div class="mast-actions">
        <LangSwitch />
        <button v-if="screen === 'studio'" class="fresh" type="button" @click="fresh">{{ t('fresh') }}</button>
      </div>
    </header>

    <StepsBar v-if="screen === 'studio'" :steps="STEPS" :current="step" />

    <p v-if="err && !legalId" class="banner" role="alert"><b>{{ t('error') }}</b>{{ err }}</p>

    <main v-if="legalId" class="stage-slot">
      <LegalPage :page="legalId" />
    </main>
    <main v-else id="studio" class="stage-slot">
      <UploadStep
        v-if="screen === 'home'"
        :busy="uploading"
        :resume-name="lastName"
        :sep="sep"
        @update:sep="sep = $event"
        @file="onFile"
        @resume="resumeLast"
      />
      <TrimStep v-else-if="step === 'trim' && project" :project="project" :busy="trimming" @confirm="onTrim" />
      <AnalyzeStep v-else-if="step === 'analyze' && project" :project="project" @retry="retryAnalyze" />
      <BoothStep
        v-else-if="step === 'booth' && project"
        :project="project"
        @update="onUpdate"
        @play="go('play')"
      />
      <PlayStep v-else-if="step === 'play' && project" :project="project" @back="go('booth')" />
    </main>
    <SeoArticle v-if="screen === 'home'" />
    <SiteFooter v-if="screen !== 'studio'" />
  </div>
</template>
