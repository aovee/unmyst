<script setup lang="ts">
const toast = useToast()
const { t } = useI18n()
const route = useRoute()
const localePath = useLocalePath()
const { isNotificationsSlideoverOpen } = useDashboard()
const { unread } = useNotifications()

const links = computed(() => [
  {
    label: t('nav.thisMonth'),
    icon: 'i-lucide-calendar',
    to: localePath('/dashboard'),
    exact: true
  },
  {
    label: t('nav.subscriptions'),
    icon: 'i-lucide-credit-card',
    to: localePath('/dashboard/subscriptions'),
    exact: false
  },
  {
    label: t('nav.forecast'),
    icon: 'i-lucide-chart-column',
    to: localePath('/dashboard/forecast'),
    exact: false
  }
])

function isActive(link: { to: string; exact: boolean }): boolean {
  return link.exact ? route.path === link.to : route.path.startsWith(link.to)
}

// Adding from the mobile tab bar refreshes every view backed by the shared
// `subscriptions` fetch (see useSubscriptions).
function onSaved() {
  refreshNuxtData('subscriptions')
}

onMounted(async () => {
  const cookie = useCookie('cookie-consent', {
    maxAge: 60 * 60 * 24 * 365
  })
  if (cookie.value === 'accepted') {
    return
  }

  toast.add({
    title: t('cookie.message'),
    duration: 0,
    close: false,
    actions: [
      {
        label: t('cookie.accept'),
        color: 'neutral',
        variant: 'outline',
        onClick: () => {
          cookie.value = 'accepted'
        }
      },
      {
        label: t('cookie.optOut'),
        color: 'neutral',
        variant: 'ghost'
      }
    ]
  })
})
</script>

<template>
  <div class="flex min-h-svh bg-muted/40 text-default">
    <!-- Side menu (wide screens) -->
    <aside
      class="sticky top-0 hidden h-svh w-60 shrink-0 flex-col gap-5 border-r border-default bg-default px-3.5 py-5 lg:flex"
    >
      <AppLogo size="xs" :to="localePath('/dashboard')" class="px-2" />

      <nav :aria-label="$t('nav.main')" class="flex flex-col gap-0.5">
        <NuxtLink
          v-for="link in links"
          :key="link.to"
          :to="link.to"
          class="flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm transition-colors"
          :class="
            isActive(link)
              ? 'bg-primary-50 font-semibold text-primary-800 dark:bg-primary-900 dark:text-primary-100'
              : 'text-toned hover:bg-muted'
          "
          :aria-current="isActive(link) ? 'page' : undefined"
        >
          <UIcon :name="link.icon" class="size-4.5" />
          {{ link.label }}
        </NuxtLink>
        <button
          type="button"
          class="flex cursor-pointer items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm text-toned transition-colors hover:bg-muted"
          @click="isNotificationsSlideoverOpen = true"
        >
          <UIcon name="i-lucide-bell" class="size-4.5" />
          {{ $t('notifications.title') }}
          <ClientOnly>
            <span
              v-if="unread.length"
              class="ml-auto rounded-full bg-primary px-1.5 text-xs font-semibold text-inverted"
              :aria-label="$t('notifications.unread', unread.length)"
            >
              {{ unread.length }}
            </span>
          </ClientOnly>
        </button>
      </nav>

      <div class="mt-auto border-t border-default pt-3">
        <UserMenu />
      </div>
    </aside>

    <main class="min-w-0 flex-1 px-4 pt-6 pb-28 sm:px-8 lg:pb-12">
      <slot />
    </main>

    <!-- Tab bar (phones) -->
    <nav
      :aria-label="$t('nav.main')"
      class="fixed inset-x-0 bottom-0 z-30 flex h-[calc(4.5rem+env(safe-area-inset-bottom))] items-start justify-around border-t border-default bg-default pt-2.5 lg:hidden"
    >
      <NuxtLink
        v-for="link in links.slice(0, 2)"
        :key="link.to"
        :to="link.to"
        class="flex min-w-16 flex-col items-center gap-0.5 text-[11px]"
        :class="isActive(link) ? 'font-semibold text-primary' : 'text-muted'"
        :aria-current="isActive(link) ? 'page' : undefined"
      >
        <UIcon :name="link.icon" class="size-5.5" />
        {{ link.label }}
      </NuxtLink>
      <SubscriptionAddDialog @saved="onSaved">
        <button
          type="button"
          class="flex min-w-16 cursor-pointer flex-col items-center gap-0.5 text-[11px] text-muted"
        >
          <UIcon name="i-lucide-circle-plus" class="size-5.5" />
          {{ $t('nav.add') }}
        </button>
      </SubscriptionAddDialog>
      <button
        type="button"
        class="relative flex min-w-16 cursor-pointer flex-col items-center gap-0.5 text-[11px] text-muted"
        @click="isNotificationsSlideoverOpen = true"
      >
        <UIcon name="i-lucide-bell" class="size-5.5" />
        <ClientOnly>
          <span
            v-if="unread.length"
            class="absolute -top-1 left-1/2 ml-1 rounded-full bg-primary px-1 text-[10px] font-semibold text-inverted"
            :aria-label="$t('notifications.unread', unread.length)"
          >
            {{ unread.length }}
          </span>
        </ClientOnly>
        {{ $t('notifications.title') }}
      </button>
      <div class="flex min-w-16 flex-col items-center">
        <UserMenu collapsed />
      </div>
    </nav>

    <NotificationsSlideover />
  </div>
</template>
