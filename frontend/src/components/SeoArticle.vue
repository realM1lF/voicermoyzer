<script setup lang="ts">
import { computed } from 'vue'
import { locale } from '../i18n/locale'
import { seoPages, type SeoSection } from '../seo/content'

const page = computed(() => seoPages[locale.value])

function isFaq(section: SeoSection) {
  return section === page.value.sections[page.value.sections.length - 1]
}
</script>

<template>
  <article class="seo-article" :lang="page.htmlLang">
    <h1>{{ page.h1 }}</h1>
    <p class="lede" v-html="page.lede"></p>
    <section v-for="section in page.sections" :key="section.h2" :id="isFaq(section) ? 'faq' : undefined">
      <h2>{{ section.h2 }}</h2>
      <p v-for="(para, i) in section.body" :key="i" v-html="para"></p>
      <section v-for="sub in section.h3 ?? []" :key="sub.heading">
        <h3>{{ sub.heading }}</h3>
        <p v-for="(para, i) in sub.body" :key="i">{{ para }}</p>
      </section>
      <details v-for="faq in isFaq(section) ? page.faqs : []" :key="faq.q">
        <summary>
          <h3>{{ faq.q }}</h3>
        </summary>
        <p>{{ faq.a }}</p>
      </details>
    </section>
  </article>
</template>
