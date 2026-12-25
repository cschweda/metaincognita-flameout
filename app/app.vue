<script setup lang="ts">
const SITE = 'https://flameout.metaincognita.com'
const DESCRIPTION = 'Free crash game simulator in the style of Aviator, JetX, Spaceman and Cash or Crash. Learn the math behind the house edge. No real money.'

// One canonical URL per route, with a trailing slash: Netlify serves each
// prerendered page at /learn/ and answers /learn with a 301, and a canonical
// should name the URL that answers directly. og:url follows it, so a shared
// /learn link is attributed to /learn/ and not to the home page.
const route = useRoute()
const path = computed(() => route.path.replace(/\/+$/, ''))
const canonical = computed(() => `${SITE}${path.value}/`)

const { public: { buildDate } } = useRuntimeConfig()

// Names for the WebPage node below; they match each page's own <title>.
const PAGE_NAMES: Record<string, string> = {
  '': 'Flameout — Crash Game Simulator',
  '/learn': 'Learn — The Mathematics of Crash Games | Flameout',
  '/history': 'Round History | Flameout',
  '/ladder': 'Ladder | Flameout',
  '/pigeon': 'Fountain Pigeon | Flameout',
  '/stats': 'Stats & Exact Odds | Flameout',
  '/lab': 'Sim Lab | Flameout',
  '/story': 'The Story Behind Each Game | Flameout'
}

// Structured data for search engines and AI systems: what the site is, who
// publishes it, and when it was first published and last built. A JSON-LD
// block is data, not script, so the CSP does not need a hash for it.
const jsonLd = computed(() => JSON.stringify({
  '@context': 'https://schema.org',
  '@graph': [
    {
      '@type': 'Organization',
      '@id': 'https://metaincognita.com/#organization',
      'name': 'Metaincognita',
      'url': 'https://metaincognita.com'
    },
    {
      '@type': 'WebSite',
      '@id': `${SITE}/#website`,
      'url': `${SITE}/`,
      'name': 'Flameout',
      'description': DESCRIPTION,
      'inLanguage': 'en',
      'publisher': { '@id': 'https://metaincognita.com/#organization' }
    },
    {
      '@type': 'WebApplication',
      '@id': `${SITE}/#app`,
      'url': `${SITE}/`,
      'name': 'Flameout — Crash Game Simulator',
      'description': DESCRIPTION,
      'image': `${SITE}/og.png`,
      'applicationCategory': 'EducationalApplication',
      'keywords': ['crash game', 'crash game simulator', 'casino mathematics', 'house edge', ...CRASH_INSPIRATION_NAMES.map(name => `${name} crash game`)].join(', '),
      'operatingSystem': 'Any',
      'browserRequirements': 'Requires JavaScript',
      'inLanguage': 'en',
      'isAccessibleForFree': true,
      'offers': { '@type': 'Offer', 'price': '0', 'priceCurrency': 'USD' },
      'author': { '@id': 'https://metaincognita.com/#organization' },
      'publisher': { '@id': 'https://metaincognita.com/#organization' },
      'datePublished': '2026-04-05',
      'dateModified': buildDate
    },
    {
      '@type': 'WebPage',
      '@id': `${canonical.value}#webpage`,
      'url': canonical.value,
      'name': PAGE_NAMES[path.value] ?? PAGE_NAMES[''],
      'isPartOf': { '@id': `${SITE}/#website` },
      'about': { '@id': `${SITE}/#app` },
      'author': { '@id': 'https://metaincognita.com/#organization' },
      'inLanguage': 'en',
      'datePublished': '2026-04-05',
      'dateModified': buildDate
    }
  ]
}))

useHead({
  meta: [
    { name: 'viewport', content: 'width=device-width, initial-scale=1' },
    { name: 'author', content: 'Metaincognita' }
  ],
  link: [
    { rel: 'icon', href: '/favicon.ico' },
    { rel: 'canonical', href: canonical }
  ],
  script: [
    { key: 'ld-json', type: 'application/ld+json', innerHTML: jsonLd }
  ],
  htmlAttrs: {
    lang: 'en'
  }
})

useSeoMeta({
  title: 'Flameout — Crash Game Simulator',
  description: DESCRIPTION,
  ogTitle: 'Flameout — Crash Game Simulator | Metaincognita',
  ogDescription: 'Watch the multiplier climb. Cash out before the crash. Then see why the house always wins.',
  ogType: 'website',
  ogUrl: canonical,
  ogImage: `${SITE}/og.png`,
  ogImageWidth: 1200,
  ogImageHeight: 630,
  ogImageAlt: 'Flameout: a gold rocket climbing through a candy land, a neon city and a volcano on the Vegas strip, past a small pigeon in goggles',
  twitterCard: 'summary_large_image'
})
</script>

<template>
  <UApp>
    <NuxtLayout>
      <NuxtPage />
    </NuxtLayout>
  </UApp>
</template>
