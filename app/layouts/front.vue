<script setup lang="ts">
const { t, locale, locales, setLocale } = useI18n()
const localePath = useLocalePath()
// Signed-in visitors get a direct way back to the app instead of sign-in links.
const { loggedIn } = useUserSession()

const APP_VERSION = 'v0.4.2'
const BUILD_DATE = new Date('2026-10-03')

const buildLabel = computed(() =>
  new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  }).format(BUILD_DATE)
)

const navLinks = computed(() => [
  { label: t('front.nav.howItWorks'), to: '#how-it-works' },
  { label: t('front.nav.calculations'), to: '#calculations' },
  { label: t('front.nav.faq'), to: '#faq' }
])

const footerLinks = computed(() => [
  { label: t('front.footer.source'), to: 'https://github.com/aovee/unmyst' },
  {
    label: t('front.footer.report'),
    to: 'https://github.com/aovee/unmyst/issues'
  }
])

const otherLocale = computed(() =>
  locales.value.find((l) => l.code !== locale.value)
)
</script>

<template>
  <div class="flex min-h-svh flex-col bg-default text-default">
    <header
      class="sticky top-0 z-20 border-b border-default bg-default/80 backdrop-blur"
    >
      <UContainer class="flex h-16 items-center justify-between gap-6">
        <AppLogo size="xs" :to="localePath('/')" />

        <nav class="hidden flex-1 items-center gap-1 md:flex">
          <UButton
            v-for="link in navLinks"
            :key="link.to"
            :to="link.to"
            :label="link.label"
            color="neutral"
            variant="link"
          />
        </nav>

        <UButton
          v-if="loggedIn"
          :to="localePath('/dashboard')"
          :label="$t('front.nav.openDashboard')"
          trailing-icon="i-lucide-arrow-right"
        />
        <div v-else class="flex gap-2">
          <UButton
            :to="localePath('/login')"
            :label="$t('front.nav.signIn')"
            color="neutral"
            variant="outline"
          />
          <UButton
            :to="localePath('/signup')"
            :label="$t('front.nav.createAccount')"
            class="hidden sm:inline-flex"
          />
        </div>
      </UContainer>
    </header>

    <main class="flex-1">
      <slot />
    </main>

    <footer class="border-t border-default">
      <UContainer
        class="flex flex-col gap-4 py-8 sm:flex-row sm:items-start sm:justify-between"
      >
        <div class="flex flex-col gap-1">
          <div class="flex items-center gap-2 text-sm text-muted">
            <UColorModeImage
              light="/unmyst-mark-light.svg"
              dark="/unmyst-mark-dark.svg"
              alt=""
              :width="16"
              :height="16"
            />
            {{
              $t('front.footer.version', {
                version: APP_VERSION,
                date: buildLabel
              })
            }}
          </div>
          <p class="text-xs text-dimmed">
            {{ $t('front.footer.madeBy') }}
          </p>
        </div>

        <div class="flex flex-wrap items-center gap-1">
          <UButton
            v-for="link in footerLinks"
            :key="link.label"
            :to="link.to"
            :label="link.label"
            color="primary"
            variant="link"
            size="sm"
          />
          <UButton
            v-if="otherLocale"
            :label="otherLocale.code.toUpperCase()"
            color="neutral"
            variant="ghost"
            size="sm"
            @click="setLocale(otherLocale.code)"
          />
        </div>
      </UContainer>
    </footer>
  </div>
</template>
