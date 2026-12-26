// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/eslint',
    '@nuxt/ui',
    '@pinia/nuxt'
  ],

  // Full static generation: every route is rendered to real HTML at build
  // time (titles, meta, and the learn-page content are crawlable without
  // JS). The game itself stays client-only via its route rule below —
  // canvas, rAF loop, and localStorage session never run on the server.
  ssr: true,

  devtools: {
    enabled: true
  },

  // Also set in app.vue, but /game is client-only: its prerendered shell is
  // built from this, and without it the page had no <title> and no lang
  // until the JavaScript arrived.
  app: {
    head: {
      htmlAttrs: { lang: 'en' },
      title: 'Flameout — Crash Game Simulator',
      // Plausible analytics (cookieless, no personal data). Declared here
      // rather than in app.vue so the client-only /game shell carries it too.
      // The loader is allowed by host in the CSP and the inline stub by its
      // sha256, which scripts/write-csp.mjs picks up from the built HTML like
      // any other inline script. Plausible ignores localhost on its own.
      script: [
        { src: 'https://plausible.io/js/pa-SLSHPt7luWlK_P0pP2nTZ.js', async: true },
        { innerHTML: 'window.plausible=window.plausible||function(){(plausible.q=plausible.q||[]).push(arguments)},plausible.init=plausible.init||function(i){plausible.o=i||{}};plausible.init()' }
      ]
    }
  },

  css: ['~/assets/css/main.css'],

  colorMode: {
    preference: 'dark',
    fallback: 'dark'
  },

  spaLoadingTemplate: true,

  // The day this build was made, for dateModified in the JSON-LD (app.vue).
  runtimeConfig: {
    public: {
      buildDate: new Date().toISOString().slice(0, 10)
    }
  },

  // Every route is listed rather than left to the prerender crawler: /game
  // is reached by router.push from the setup screen, and its rule also has
  // to switch SSR off.
  routeRules: {
    '/': { prerender: true },
    '/learn': { prerender: true },
    '/history': { prerender: true },
    // The old name of Stats. Here, not in netlify.toml: the generated _redirects
    // file is read first, and ends in a catch-all
    '/analysis': { redirect: { to: '/stats/', statusCode: 301 } },
    '/stats': { prerender: true },
    '/lab': { prerender: true },
    '/story': { prerender: true },
    '/trophies': { prerender: true },
    '/game': { ssr: false, prerender: true },
    '/ladder': { ssr: false, prerender: true },
    '/pigeon': { ssr: false, prerender: true }
  },

  experimental: {
    payloadExtraction: true
  },

  compatibilityDate: '2025-01-15',

  nitro: {
    preset: 'netlify_static'
  },

  eslint: {
    config: {
      stylistic: {
        commaDangle: 'never',
        braceStyle: '1tbs'
      }
    }
  },

  // Bundle all icons used in source into the client build. Without this,
  // @nuxt/icon falls back to fetching icon data from api.iconify.design at
  // runtime on static hosting — which the CSP (connect-src 'self') blocks,
  // so the icon renders as nothing at all.
  //
  // `scan` reads only this app's own source: its globs are
  // **/*.{vue,jsx,tsx,md,mdc,mdx,yml,yaml} and node_modules is excluded.
  // Two kinds of icon are therefore invisible to it and must be listed here
  // by hand, or they fail in production and nowhere else.
  icon: {
    clientBundle: {
      scan: true,
      icons: [
        // 1. Named in .ts, which the scan globs don't cover — GAME_MODES.
        'lucide:flame',
        'lucide:swords',
        'lucide:bird',
        'lucide:diamond',
        'lucide:split',
        'lucide:trending-down',
        'lucide:arrow-up-narrow-wide',
        'lucide:radar',
        // …and GAME_PAGES
        'lucide:chart-no-axes-combined',
        'lucide:flask-conical',
        'lucide:scroll-text',
        'lucide:feather',

        // 2. Nuxt UI's own defaults (app.config `ui.icons`), rendered from
        // inside node_modules — never scanned, and they appear in none of
        // our templates, which is exactly what makes them easy to miss.
        // Every UModal's close button is `ui.icons.close`: How to Play,
        // Leave Game?, and Start New Game? all shipped with an invisible ×.
        'lucide:x', // ui.icons.close — UModal ×3, UToast
        'lucide:loader-circle' // ui.icons.loading — UButton/UInput `loading`
      ]
    }
  }
})
