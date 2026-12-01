<script setup lang="ts">
const localePath = useLocalePath()
</script>

<template>
  <div
    class="flex min-h-svh flex-col items-center gap-7 bg-muted/40 px-4 py-12"
  >
    <NuxtLink :to="localePath('/')">
      <AppLogo size="sm" />
    </NuxtLink>

    <div
      class="w-full max-w-100 rounded-2xl border border-default bg-default p-8"
    >
      <slot />
    </div>

    <ul class="flex w-full max-w-100 flex-col gap-2 text-[13px] text-muted">
      <li class="flex gap-2">
        <span class="text-primary" aria-hidden="true">•</span>
        {{ $t('auth.notes.bank') }}
      </li>
      <li class="flex gap-2">
        <span class="text-primary" aria-hidden="true">•</span>
        {{ $t('auth.notes.link') }}
      </li>
    </ul>
  </div>
</template>
