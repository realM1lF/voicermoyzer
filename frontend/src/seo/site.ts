function resolveOrigin(): string {
  const fromEnv = import.meta.env.VITE_SITE_URL
  if (fromEnv) return fromEnv.replace(/\/$/, '')
  if (typeof location !== 'undefined') return location.origin
  return ''
}

export const SITE_ORIGIN = resolveOrigin()

export function absoluteUrl(path: string): string {
  return `${SITE_ORIGIN}${path}`
}
