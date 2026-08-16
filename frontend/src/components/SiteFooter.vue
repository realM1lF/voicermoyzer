<script setup lang="ts">
import { locale, pathFor } from '../i18n/locale'
import { t } from '../i18n/ui'
</script>

<template>
  <footer class="site-foot">
    <nav :aria-label="t('legalNav')">
      <a :href="pathFor(locale, 'impressum')">{{ t('impressum') }}</a>
      <a :href="pathFor(locale, 'privacy')">{{ t('privacy') }}</a>
      <a :href="pathFor(locale, 'licenses')">{{ t('licenses') }}</a>
    </nav>
  </footer>
</template>
