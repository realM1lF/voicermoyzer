export const SITE_ORIGIN = (import.meta.env.VITE_SITE_URL ?? 'https://example.com').replace(/\/$/, '')

export function absoluteUrl(path: string): string {
  return `${SITE_ORIGIN}${path}`
}
