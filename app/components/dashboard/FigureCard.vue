<script setup lang="ts">
const props = defineProps<{
  figure: Figure
  direction: 'next' | 'prev'
}>()
</script>

<template>
  <div
    class="flex min-w-0 flex-col rounded-xl border border-default bg-default px-4 py-3.5"
  >
    <span class="text-[13px] text-muted">{{ figure.label }}</span>
    <span class="relative inline-grid">
      <Transition :name="`month-${direction}`">
        <span
          :key="figure.value"
          class="font-numbers text-xl sm:text-2xl"
          :class="figure.lead ? 'text-primary' : 'text-highlighted'"
        >
          {{ figure.value }}
        </span>
      </Transition>
    </span>
    <span class="relative inline-grid">
      <Transition :name="`month-${direction}`">
        <span :key="figure.caption" class="truncate text-xs text-muted">{{
          figure.caption
        }}</span>
      </Transition>
    </span>
  </div>
</template>
