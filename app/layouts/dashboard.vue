<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'

const toast = useToast()
const { t } = useI18n()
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

const sideLinks = computed(() => [
  ...links.value,
  {
    label: t('nav.notifications'),
    icon: 'i-lucide-bell',
    onClick: () => {
      isNotificationsSlideoverOpen.value = true
    },
    slot: 'notifications' as const
  }
])

const bottomLinks = computed<NavigationMenuItem[]>(() => [
  ...links.value,
  {
    label: t('nav.notifications'),
    icon: 'i-lucide-bell',
    onClick: () => {
      isNotificationsSlideoverOpen.value = true
    },
    chip: !!unread.value.length
  }
])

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
  <UDashboardGroup unit="rem">
    <UDashboardSidebar
      id="default"
      collapsible
      resizable
      :ui="{ footer: 'lg:border-t lg:border-default' }"
    >
      <template #header="{ collapsed }">
        <AppLogo
          size="sm"
          :to="localePath('/dashboard')"
          class="px-2"
          :collapsed="collapsed"
        />
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu
          orientation="vertical"
          :items="sideLinks"
          class="w-full"
          :collapsed="collapsed"
          :ui="{
            link: 'py-2.5'
          }"
        >
          <template #notifications-trailing>
            <UBadge
              v-if="unread.length"
              :label="unread.length"
              color="neutral"
              variant="subtle"
              size="sm"
            />
          </template>
        </UNavigationMenu>
      </template>

      <template #footer="{ collapsed }">
        <UserMenu :collapsed="collapsed" />
      </template>
    </UDashboardSidebar>

    <div class="lg:hidden">
      <UNavigationMenu
        orientation="horizontal"
        :items="bottomLinks"
        class="w-full fixed inset-x-0 bottom-0 z-50 bg-default/90 backdrop-blur-md"
        :ui="{
          root: 'justify-center border-t border-default py-2',
          item: 'py-0',
          link: 'flex-col gap-1 px-3',
          linkLeadingIcon: 'size-5',
          linkLabel: 'text-[10px]/3 font-normal'
        }"
      >
        <template #list-trailing>
          <UserMenu mobile />
        </template>
      </UNavigationMenu>
    </div>

    <slot />

    <NotificationsSlideover />
  </UDashboardGroup>
</template>
