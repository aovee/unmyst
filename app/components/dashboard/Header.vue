<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    contentAlign?: 'top' | 'center' | 'bottom'
  }>(),
  {
    contentAlign: 'top'
  }
)

const alignClass = computed(() => {
  switch (props.contentAlign) {
    case 'top':
      return 'items-start'
    case 'center':
      return 'items-center'
    case 'bottom':
      return 'items-end'
  }
})
</script>

<template>
  <div class="flex flex-wrap gap-3" :class="alignClass">
    <slot name="left">
      <h1
        class="relative inline-grid min-w-44 font-title text-2xl font-bold text-highlighted"
      >
        {{ title ?? $t('dashboard.title') }}
        <span v-if="subtitle" class="text-muted text-sm mt-1 font-normal">
          {{ subtitle }}
        </span>
      </h1>
    </slot>

    <div class="flex-1" />

    <slot name="right" />
  </div>
</template>
