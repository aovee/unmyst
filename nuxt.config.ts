// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: [
    '@nuxt/ui',
    '@vueuse/nuxt',
    '@nuxthub/core',
    'nuxt-auth-utils',
    'nuxt-charts',
    'nuxt-email-renderer',
    '@nuxtjs/i18n',
    '@vercel/analytics',
    '@vercel/speed-insights'
  ],

  devtools: {
    enabled: true
  },

  css: ['~/assets/css/main.css'],

  runtimeConfig: {
    resendKey: '',
    emailFrom: '',
    // Shared secret for scheduled calls (Vercel sends it as a Bearer token).
    // Read from CRON_SECRET or NUXT_CRON_SECRET.
    cronSecret: '',
    oauth: {
      google: {
        clientId: process.env.NUXT_OAUTH_GOOGLE_CLIENT_ID,
        clientSecret: process.env.NUXT_OAUTH_GOOGLE_CLIENT_SECRET
      }
    },
    public: {
      siteUrl: 'https://unmyst.app',
      logoDevToken: process.env.NUXT_PUBLIC_LOGO_DEV_TOKEN
    },
    session: {
      name: process.env.SESSION_COOKIE_NAME || 'unmyst_session',
      maxAge: 60 * 60 * 24 * 7, // 7 days
      cookie: {
        maxAge: 60 * 60 * 24 * 7 // persist cookie across browser restarts
      }
    }
  },

  routeRules: {
    '/api/**': {
      cors: true
    }
  },

  compatibilityDate: '2026-06-30',

  hub: {
    db: 'sqlite'
  },

  i18n: {
    defaultLocale: 'en',
    // Default locale served unprefixed (`/`, `/dashboard`); other locales get a
    // path prefix (`/fr`, `/fr/dashboard`) so each language has a distinct,
    // indexable URL. `baseUrl` makes the auto-generated canonical + hreflang
    // links absolute.
    strategy: 'prefix_except_default',
    baseUrl: 'https://unmyst.app',
    locales: [
      { code: 'en', name: 'English', language: 'en-GB', file: 'en.json' },
      { code: 'fr', name: 'Français', language: 'fr-FR', file: 'fr.json' }
    ],
    detectBrowserLanguage: {
      useCookie: true,
      cookieKey: 'unmyst-locale',
      redirectOn: 'root'
    }
  }
})
