<script setup lang="ts">
import { hrefForLocale, locale } from '../i18n/locale'
import { t } from '../i18n/ui'
</script>

<template>
  <nav class="langs" :aria-label="t('langNav')">
    <a
      :href="hrefForLocale('de')"
      hreflang="de"
      lang="de"
      :aria-current="locale === 'de' ? 'page' : undefined"
    >DE</a>
    <a
      :href="hrefForLocale('en')"
      hreflang="en"
      lang="en"
      :aria-current="locale === 'en' ? 'page' : undefined"
    >EN</a>
  </nav>
</template>
