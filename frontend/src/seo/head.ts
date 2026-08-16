import type { Locale } from '../i18n/locale'
import { pathFor } from '../i18n/locale'
import type { LegalPage } from '../legal/copy'
import type { SeoPage } from './content'
import { absoluteUrl, SITE_ORIGIN } from './site'

function upsertMeta(kind: 'name' | 'property', key: string, content: string) {
  const sel = `meta[${kind}="${key}"]`
  let el = document.head.querySelector(sel) as HTMLMetaElement | null
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(kind, key)
    document.head.appendChild(el)
  }
  el.content = content
}

function upsertLink(rel: string, href: string, hreflang?: string) {
  const sel = hreflang ? `link[rel="${rel}"][hreflang="${hreflang}"]` : `link[rel="${rel}"]:not([hreflang])`
  let el = document.head.querySelector(sel) as HTMLLinkElement | null
  if (!el) {
    el = document.createElement('link')
    el.rel = rel
    if (hreflang) el.hreflang = hreflang
    document.head.appendChild(el)
  }
  el.href = href
}

function removeMeta(kind: 'name' | 'property', key: string) {
  document.head.querySelector(`meta[${kind}="${key}"]`)?.remove()
}

function upsertJsonLd(data: unknown) {
  let el = document.getElementById('seo-jsonld') as HTMLScriptElement | null
  if (!el) {
    el = document.createElement('script')
    el.id = 'seo-jsonld'
    el.type = 'application/ld+json'
    document.head.appendChild(el)
  }
  el.textContent = JSON.stringify(data)
}

export function applySeoHead(page: SeoPage) {
  const here = absoluteUrl(page.path)
  const de = absoluteUrl('/')
  const en = absoluteUrl('/en/')

  document.title = page.title
  document.documentElement.lang = page.htmlLang
  removeMeta('name', 'robots')

  upsertMeta('name', 'description', page.description)
  upsertLink('canonical', here)
  upsertLink('alternate', de, 'de')
  upsertLink('alternate', en, 'en')
  upsertLink('alternate', de, 'x-default')

  upsertMeta('property', 'og:type', 'website')
  upsertMeta('property', 'og:locale', page.htmlLang)
  upsertMeta('property', 'og:title', page.ogTitle)
  upsertMeta('property', 'og:description', page.ogDescription)
  upsertMeta('property', 'og:url', here)
  upsertMeta('property', 'og:site_name', 'Voicermoyzer')
  upsertMeta('name', 'twitter:card', 'summary')

  upsertJsonLd({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        '@id': `${SITE_ORIGIN}/#organization`,
        name: 'Voicermoyzer',
        url: SITE_ORIGIN,
      },
      {
        '@type': 'WebSite',
        '@id': `${SITE_ORIGIN}/#website`,
        name: 'Voicermoyzer',
        url: SITE_ORIGIN,
        inLanguage: ['de', 'en'],
        publisher: { '@id': `${SITE_ORIGIN}/#organization` },
      },
      {
        '@type': 'WebPage',
        '@id': `${here}#webpage`,
        url: here,
        name: page.title,
        description: page.description,
        inLanguage: page.htmlLang,
        isPartOf: { '@id': `${SITE_ORIGIN}/#website` },
        mainEntity: { '@id': `${here}#faq` },
      },
      {
        '@type': 'SoftwareApplication',
        '@id': `${SITE_ORIGIN}/#app`,
        name: 'Voicermoyzer',
        applicationCategory: 'MultimediaApplication',
        operatingSystem: 'Web browser',
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'EUR' },
      },
      {
        '@type': 'FAQPage',
        '@id': `${here}#faq`,
        isPartOf: { '@id': `${here}#webpage` },
        mainEntity: page.faqs.map((faq) => ({
          '@type': 'Question',
          name: faq.q,
          acceptedAnswer: { '@type': 'Answer', text: faq.a },
        })),
      },
    ],
  })
}

export function applyStudioHead(loc: Locale) {
  const here = absoluteUrl(pathFor(loc, 'studio'))
  document.title = loc === 'de' ? 'Kabine | Voicermoyzer' : 'Booth | Voicermoyzer'
  document.documentElement.lang = loc
  upsertMeta('name', 'robots', 'noindex, follow')
  upsertMeta(
    'name',
    'description',
    loc === 'de'
      ? 'Zuschnitt, Tonspur, Aufnahme. Lokal in der Kabine.'
      : 'Trim, stems, record. Local booth.',
  )
  upsertLink('canonical', here)
  upsertLink('alternate', absoluteUrl(pathFor('de', 'studio')), 'de')
  upsertLink('alternate', absoluteUrl(pathFor('en', 'studio')), 'en')
  upsertLink('alternate', absoluteUrl(pathFor('de', 'studio')), 'x-default')
  upsertMeta('property', 'og:type', 'website')
  upsertMeta('property', 'og:locale', loc)
  upsertMeta('property', 'og:title', document.title)
  upsertMeta('property', 'og:url', here)
  upsertMeta('property', 'og:site_name', 'Voicermoyzer')
  upsertMeta('name', 'twitter:card', 'summary')
  document.getElementById('seo-jsonld')?.remove()
}

export function applyLegalHead(page: LegalPage, loc: Locale) {
  const here = absoluteUrl(pathFor(loc, page.id))
  document.title = page.title
  document.documentElement.lang = loc
  removeMeta('name', 'robots')
  upsertMeta('name', 'description', page.description)
  upsertLink('canonical', here)
  upsertLink('alternate', absoluteUrl(pathFor('de', page.id)), 'de')
  upsertLink('alternate', absoluteUrl(pathFor('en', page.id)), 'en')
  upsertLink('alternate', absoluteUrl(pathFor('de', page.id)), 'x-default')
  upsertMeta('property', 'og:type', 'website')
  upsertMeta('property', 'og:locale', loc)
  upsertMeta('property', 'og:title', page.title)
  upsertMeta('property', 'og:description', page.description)
  upsertMeta('property', 'og:url', here)
  upsertMeta('property', 'og:site_name', 'Voicermoyzer')
  upsertMeta('name', 'twitter:card', 'summary')
  document.getElementById('seo-jsonld')?.remove()
}
