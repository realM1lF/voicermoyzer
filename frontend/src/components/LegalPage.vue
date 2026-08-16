<script setup lang="ts">
import { computed } from 'vue'
import { locale, type LegalId } from '../i18n/locale'
import { legalPages } from '../legal/copy'
import LegalBlock from './LegalBlock.vue'

const props = defineProps<{
  page: LegalId
}>()

const doc = computed(() => legalPages[locale.value][props.page])
</script>

<template>
  <article class="legal">
    <h1>{{ doc.h1 }}</h1>
    <p v-if="doc.intro" class="lede">{{ doc.intro }}</p>
    <LegalBlock v-for="(section, i) in doc.sections" :key="i" :block="section" :depth="0" />
  </article>
</template>
