<script setup lang="ts">
import { t } from '../i18n/ui'

defineProps<{
  steps: { id: string; label: string }[]
  current: string
}>()
</script>

<template>
  <nav class="stepper" :aria-label="steps.find((item) => item.id === current)?.label ?? t('stepsNav')">
    <ol>
      <li
        v-for="(item, i) in steps"
        :key="item.id"
        :class="{
          now: item.id === current,
          done: steps.findIndex((step) => step.id === current) > i,
        }"
      >
        <i class="step-dot" aria-hidden="true" />
        <span>{{ item.label }}</span>
      </li>
    </ol>
  </nav>
</template>
