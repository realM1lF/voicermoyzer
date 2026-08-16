<script setup lang="ts">
defineProps<{
  index: number
  total: number
  stamp: string
  text: string
  speaker?: number
}>()
</script>

<template>
  <div class="cue">
    <i class="spk" :class="`spk-${(speaker ?? 0) % 4}`" aria-hidden="true" />
    <small>{{ index }} / {{ total }} · {{ stamp }}</small>
    <p>{{ text }}</p>
  </div>
</template>
