<script setup lang="ts">
import { locale, pathFor } from '../i18n/locale'
import { t } from '../i18n/ui'
</script>

<template>
  <footer class="site-foot">
    <nav :aria-label="t('licenses')">
      <a :href="pathFor(locale, 'licenses')">{{ t('licenses') }}</a>
    </nav>
  </footer>
</template>
