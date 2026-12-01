<script setup lang="ts">
import { addDays, isBefore } from 'date-fns'
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{ subscriptions: Subscription[] }>()
const emit = defineEmits<{ refresh: [] }>()

const locale = useLocale()
const { t } = useI18n()
const toast = useToast()

const { suggestions } = useAnnualPlanSuggestions(() => props.subscriptions)

function money(cents: number, s: Subscription): string {
  return formatCurrency(cents, s.currency, locale.value)
}

// Plain notes on what may need a decision soon: trials ending in the next
// 30 days, pauses with an end date, and plans cheaper on a yearly price.
const items = computed(() => {
  const soon = addDays(new Date(), 30)
  const out: {
    key: string
    service: string
    text: string
    warn?: boolean
    dismiss?: Subscription
  }[] = []

  for (const s of props.subscriptions) {
    const end = trialEndDate(s)
    if (end && isInTrial(s) && isBefore(end, soon)) {
      out.push({
        key: `trial-${s.id}`,
        service: s.service,
        warn: s.automaticConversion,
        text: t(
          s.automaticConversion
            ? 'dashboard.toCheck.trialConverts'
            : 'dashboard.toCheck.trialEnds',
          {
            date: formatDate(end, locale.value),
            amount: money(personalAmount(s), s),
            cycle: t(`cycle.${s.cycle}`).toLowerCase()
          }
        )
      })
    }
    if (s.status === 'paused' && s.resumeAt) {
      out.push({
        key: `paused-${s.id}`,
        service: s.service,
        text: t('dashboard.toCheck.paused', {
          date: formatDate(new Date(s.resumeAt), locale.value)
        })
      })
    }
  }

  for (const sug of suggestions.value) {
    out.push({
      key: `yearly-${sug.sub.id}`,
      service: sug.sub.service,
      dismiss: sug.sub,
      text: t(
        sug.isEstimate
          ? 'dashboard.toCheck.yearlyEstimate'
          : 'dashboard.toCheck.yearly',
        { amount: money(sug.saving, sug.sub) }
      )
    })
  }
  return out
})

const dismissing = ref<string | null>(null)
async function dismiss(sub: Subscription) {
  dismissing.value = sub.id
  try {
    await $fetch(`/api/subscriptions/${sub.id}/suggestion-dismiss`, {
      method: 'POST'
    })
    emit('refresh')
  } catch {
    toast.add({ title: t('dashboard.savings.dismissError'), color: 'error' })
  } finally {
    dismissing.value = null
  }
}
</script>

<template>
  <section
    class="flex flex-col rounded-xl border border-default bg-default p-4"
  >
    <h2 class="mb-2 text-[15px] font-semibold text-highlighted">
      {{ $t('dashboard.toCheck.title') }}
    </h2>
    <div
      v-for="item in items"
      :key="item.key"
      class="flex items-start gap-3 border-t border-muted py-2.5 text-sm"
    >
      <p class="flex-1">
        <b class="font-semibold text-highlighted">{{ item.service }}</b
        >{{ $t('dashboard.toCheck.separator')
        }}<span :class="item.warn ? 'text-warning' : ''">{{ item.text }}</span>
      </p>
      <UButton
        v-if="item.dismiss"
        size="xs"
        color="neutral"
        variant="ghost"
        :loading="dismissing === item.dismiss.id"
        :label="$t('dashboard.toCheck.dismiss')"
        @click="dismiss(item.dismiss)"
      />
    </div>
    <p
      v-if="!items.length"
      class="border-t border-muted py-2.5 text-sm text-muted"
    >
      {{ $t('dashboard.toCheck.empty') }}
    </p>
  </section>
</template>
