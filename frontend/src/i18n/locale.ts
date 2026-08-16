import { ref } from 'vue'

export type Locale = 'de' | 'en'
export type LegalId = 'impressum' | 'privacy' | 'licenses'
export type Screen = 'home' | 'studio' | LegalId

const PATHS: Record<Locale, Record<Screen, string>> = {
  de: {
    home: '/',
    studio: '/studio',
    impressum: '/impressum',
    privacy: '/datenschutz',
    licenses: '/lizenzen',
  },
  en: {
    home: '/en/',
    studio: '/en/studio',
    impressum: '/en/imprint',
    privacy: '/en/privacy',
    licenses: '/en/licenses',
  },
}

const FROM_PATH: Record<string, Screen> = {
  '/studio': 'studio',
  '/en/studio': 'studio',
  '/impressum': 'impressum',
  '/en/imprint': 'impressum',
  '/datenschutz': 'privacy',
  '/en/privacy': 'privacy',
  '/lizenzen': 'licenses',
  '/en/licenses': 'licenses',
}

export const locale = ref<Locale>(localeFromPath(location.pathname))
export const screen = ref<Screen>(screenFromPath(location.pathname))

export function localeFromPath(pathname: string): Locale {
  return pathname === '/en' || pathname.startsWith('/en/') ? 'en' : 'de'
}

export function screenFromPath(pathname: string): Screen {
  const clean = pathname.replace(/\/+$/, '') || '/'
  return FROM_PATH[clean] ?? 'home'
}

export function isLegal(next: Screen): next is LegalId {
  return next === 'impressum' || next === 'privacy' || next === 'licenses'
}

export function pathFor(next: Locale, nextScreen: Screen): string {
  return PATHS[next][nextScreen]
}

export function hrefForLocale(next: Locale): string {
  const here = screenFromPath(location.pathname)
  const search = here === 'studio' ? location.search : ''
  return `${pathFor(next, here)}${search}`
}

export function applyLocale(next: Locale) {
  locale.value = next
  document.documentElement.lang = next
}

export function syncFromLocation() {
  applyLocale(localeFromPath(location.pathname))
  screen.value = screenFromPath(location.pathname)
}

export function navigate(nextScreen: Screen, opts?: { replace?: boolean }) {
  const search = nextScreen === 'studio' ? location.search : ''
  const url = `${pathFor(locale.value, nextScreen)}${search}`
  const now = `${location.pathname}${location.search}`
  if (opts?.replace) history.replaceState(null, '', url)
  else if (now !== url) history.pushState(null, '', url)
  screen.value = nextScreen
}
