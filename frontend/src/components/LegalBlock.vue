<script setup lang="ts">
import type { LegalBlock } from '../legal/copy'

defineProps<{
  block: LegalBlock
  depth: number
}>()

function html(text: string) {
  return text
    .split(/(https:\/\/[^\s]+)/g)
    .map((part) =>
      /^https:\/\//.test(part) ? `<a href="${part}" rel="noopener noreferrer">${part}</a>` : part,
    )
    .join('')
}
</script>

<template>
  <section>
    <h2 v-if="block.heading && depth === 0">{{ block.heading }}</h2>
    <h3 v-else-if="block.heading && depth === 1">{{ block.heading }}</h3>
    <h4 v-else-if="block.heading">{{ block.heading }}</h4>
    <p v-for="(para, i) in block.paragraphs ?? []" :key="i" v-html="html(para)"></p>
    <ul v-if="block.list?.length">
      <li v-for="(item, i) in block.list" :key="i">{{ item }}</li>
    </ul>
    <LegalBlock v-for="(sub, i) in block.subsections ?? []" :key="i" :block="sub" :depth="depth + 1" />
  </section>
</template>
