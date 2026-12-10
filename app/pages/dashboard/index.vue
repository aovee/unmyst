<script setup lang="ts">
import { addMonths, startOfMonth } from 'date-fns'

definePageMeta({ layout: 'dashboard' })

const { t } = useI18n()
const locale = useLocale()

useHead({ title: () => t('nav.thisMonth') })

const { subscriptions: subs, refresh } = await useSubscriptions()

// Category and run-rate figures reflect what's actually billing: paused and
// canceled plans drop out (they stay listed on the subscriptions page).
const activeSubs = computed(() => subs.value.filter((s) => isBillingActive(s)))
const currency = computed(() => subs.value[0]?.currency ?? 'EUR')

// The month on screen, moved with the ‹ › buttons. `direction` picks which
// way the content slides: forward in time slides left, back slides right.
const offset = ref(0)
const direction = ref<'next' | 'prev'>('next')
const month = computed(() => addMonths(startOfMonth(new Date()), offset.value))
const monthKey = computed(
  () => `${month.value.getFullYear()}-${month.value.getMonth()}`
)

function goTo(target: number) {
  if (target === offset.value) return
  direction.value = target > offset.value ? 'next' : 'prev'
  offset.value = target
}
const monthLabel = computed(() =>
  capitalize(
    new Intl.DateTimeFormat(locale.value, {
      month: 'long',
      year: 'numeric'
    }).format(month.value)
  )
)

const { charges, total } = useMonthCharges(subs, month)
const { nextCharge } = useUpcomingRenewals(subs)

const perMonth = computed(() =>
  activeSubs.value.reduce(
    (n, s) => n + monthlyAmount(personalAmount(s), s.cycle, s.intervalCount),
    0
  )
)
const perYear = computed(() =>
  activeSubs.value.reduce(
    (n, s) => n + annualAmount(personalAmount(s), s.cycle, s.intervalCount),
    0
  )
)

function money(cents: number, cur = currency.value): string {
  return formatCurrency(cents, cur, locale.value)
}

function when(inDays: number): string {
  if (inDays === 0) return t('relative.today').toLowerCase()
  if (inDays === 1) return t('relative.tomorrow').toLowerCase()
  return t('relative.inDays', inDays)
}

const figures = computed<Figure[]>(() => [
  {
    label: t('dashboard.figures.charged', { month: monthLabel.value }),
    value: money(total.value),
    caption: t('dashboard.figures.charges', charges.value.length),
    lead: true
  },
  {
    label: t('dashboard.figures.perMonth'),
    value: money(perMonth.value),
    caption: t('dashboard.figures.active', activeSubs.value.length)
  },
  {
    label: t('dashboard.figures.perYear'),
    value: money(perYear.value),
    caption: t('dashboard.figures.currentPrices')
  },
  {
    label: t('dashboard.figures.next'),
    value: nextCharge.value
      ? money(nextCharge.value.amount, nextCharge.value.sub.currency)
      : '—',
    caption: nextCharge.value
      ? `${nextCharge.value.sub.service}, ${when(nextCharge.value.inDays)}`
      : t('dashboard.figures.nothingScheduled')
  }
])

function day(date: Date): string {
  return String(date.getDate()).padStart(2, '0')
}
</script>

<template>
  <UDashboardPanel id="dashboard">
    <template #body>
      <div class="flex flex-col gap-6">
        <DashboardHeader>
          <template #left>
            <div class="flex flex-col lg:flex-row gap-2">
              <div class="flex justify-start items-center gap-3">
                <UButton
                  icon="i-lucide-chevron-left"
                  color="neutral"
                  variant="outline"
                  square
                  :aria-label="$t('dashboard.previousMonth')"
                  @click="goTo(offset - 1)"
                />
                <h1
                  class="relative inline-grid min-w-44 font-title text-2xl font-bold text-highlighted"
                  aria-live="polite"
                >
                  <Transition :name="`month-${direction}`">
                    <span :key="monthKey">{{ monthLabel }}</span>
                  </Transition>
                </h1>
                <UButton
                  icon="i-lucide-chevron-right"
                  color="neutral"
                  variant="outline"
                  square
                  :aria-label="$t('dashboard.nextMonth')"
                  @click="goTo(offset + 1)"
                />
              </div>
              <div>
                <UButton
                  v-if="offset !== 0"
                  color="neutral"
                  variant="soft"
                  :label="$t('dashboard.backToToday')"
                  @click="goTo(0)"
                />
              </div>
            </div>
          </template>

          <template #right>
            <UButton
              icon="i-lucide-plus"
              variant="outline"
              size="lg"
              color="primary"
              class="rounded-full lg:hidden"
              to="/dashboard/subscriptions/new"
            />
            <UButton
              variant="outline"
              icon="i-lucide-plus"
              color="primary"
              :label="$t('subscription.add.button')"
              class="hidden lg:inline-flex"
              to="/dashboard/subscriptions/new"
            />
          </template>
        </DashboardHeader>

        <!-- Four figures -->
        <div class="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <DashboardFigureCard
            v-for="f in figures"
            :key="f.label"
            :figure="f"
            :direction="direction"
          />
        </div>

        <!-- Calendar + the month's charges in order. The leaving month is laid
            over the arriving one so the page below doesn't jump. -->
        <div class="relative overflow-x-clip">
          <Transition :name="`month-${direction}`">
            <div :key="monthKey" class="flex flex-wrap items-start gap-5">
              <DashboardMonthCalendar
                :month="month"
                :charges="charges"
                class="hidden min-w-0 flex-[999_1_36rem] md:block"
              />

              <section
                class="flex min-w-0 flex-[1_1_18rem] flex-col rounded-xl border border-default bg-default px-4 py-3"
              >
                <h2 class="mb-1 text-[15px] font-semibold text-highlighted">
                  {{ $t('dashboard.monthList.title', { month: monthLabel }) }}
                </h2>
                <div
                  v-for="c in charges"
                  :key="`${c.sub.id}-${c.date.toISOString()}`"
                  class="flex items-baseline gap-3 border-t border-muted py-2 text-sm"
                >
                  <span class="w-7 font-numbers text-[13px] text-muted">{{
                    day(c.date)
                  }}</span>
                  <span class="min-w-0 flex-1 truncate">
                    {{ c.sub.service }}
                    <span v-if="isInTrial(c.sub)" class="text-xs text-warning">
                      {{ $t('dashboard.monthList.trialEnd') }}
                    </span>
                    <span
                      v-else-if="isShared(c.sub)"
                      class="text-xs text-muted"
                    >
                      {{ $t('dashboard.monthList.yourShare') }}
                    </span>
                  </span>
                  <span class="font-numbers">{{
                    money(c.amount, c.sub.currency)
                  }}</span>
                </div>
                <p
                  v-if="!charges.length"
                  class="border-t border-muted py-3 text-sm text-muted"
                >
                  {{ $t('dashboard.monthList.empty') }}
                </p>
                <div
                  class="flex justify-between border-t border-accented pt-2.5 font-semibold"
                >
                  <span>{{ $t('dashboard.monthList.total') }}</span>
                  <span class="font-numbers text-primary">{{
                    money(total)
                  }}</span>
                </div>
              </section>
            </div>
          </Transition>
        </div>

        <!-- Category split + things to check -->
        <div class="flex flex-wrap items-start gap-5">
          <DashboardCategoryBreakdown
            :subscriptions="activeSubs"
            class="min-w-0 flex-[1_1_22rem]"
          />
          <DashboardToCheck
            :subscriptions="subs"
            class="min-w-0 flex-[1_1_22rem]"
            @refresh="refresh"
          />
        </div>
      </div>
    </template>
  </UDashboardPanel>
</template>

<style scoped>
/* Month change: a short slide in the direction of travel plus a cross-fade.
   The leaving copy is taken out of the flow so nothing below it moves. */
.month-next-enter-active,
.month-next-leave-active,
.month-prev-enter-active,
.month-prev-leave-active {
  transition:
    opacity 220ms ease,
    transform 260ms cubic-bezier(0.2, 0.8, 0.2, 1);
}
.month-next-leave-active,
.month-prev-leave-active {
  position: absolute;
  inset-inline: 0;
  top: 0;
  pointer-events: none;
}
.month-next-enter-from,
.month-prev-leave-to {
  opacity: 0;
  transform: translateX(1.25rem);
}
.month-next-leave-to,
.month-prev-enter-from {
  opacity: 0;
  transform: translateX(-1.25rem);
}

@media (prefers-reduced-motion: reduce) {
  .month-next-enter-active,
  .month-next-leave-active,
  .month-prev-enter-active,
  .month-prev-leave-active {
    transition: opacity 120ms linear;
  }
  .month-next-enter-from,
  .month-next-leave-to,
  .month-prev-enter-from,
  .month-prev-leave-to {
    transform: none;
  }
}
</style>
