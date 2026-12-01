<script setup lang="ts">
const { t } = useI18n()
const locale = useLocale()
const localePath = useLocalePath()
const { loggedIn } = useUserSession()

definePageMeta({ layout: 'front' })

const seoTitle = computed(() => t('about.seoTitle'))
useHead({ title: seoTitle })
// Lead social cards with the value proposition rather than the bare brand name.
useSeoMeta({ ogTitle: seoTitle, twitterTitle: seoTitle })

function money(cents: number): string {
  return formatCurrency(cents, 'EUR', locale.value)
}
function shortDate(iso: string): string {
  return new Intl.DateTimeFormat(locale.value, {
    day: 'numeric',
    month: 'short'
  }).format(new Date(iso))
}

// Example list beside the intro (a static illustration, labelled as such).
// Amounts in cents so they format in the active locale.
const preview = computed(() => [
  {
    service: 'Netflix',
    billed: `${money(2199)} / ${t('cycle.unit.month', 1)}`,
    perMonth: 2199,
    next: '2026-12-14'
  },
  {
    service: 'YouTube Premium',
    billed: `${money(13188)} / ${t('cycle.unit.year', 1)}`,
    perMonth: 1099,
    next: '2027-01-03'
  },
  {
    service: 'NYTimes',
    billed: `${money(400)} / ${t('cycle.unit.week', 1)}`,
    perMonth: 1733,
    next: '2026-12-02'
  },
  {
    service: 'Spotify Duo',
    billed: `${money(1699)} / ${t('cycle.unit.month', 1)}, ${t('landing.preview.sharedBy', { n: 2 })}`,
    perMonth: 850,
    next: '2026-12-21'
  }
])
const previewTotal = computed(() =>
  preview.value.reduce((n, r) => n + r.perMonth, 0)
)

// A real sequence, so it is numbered.
const steps = computed(() =>
  (['one', 'two', 'three'] as const).map((k, i) => ({
    n: i + 1,
    title: t(`landing.steps.${k}.title`),
    body: t(`landing.steps.${k}.body`)
  }))
)

// The three readings, each with its rule, a worked example and its use.
const amounts = computed(() =>
  (['one', 'two', 'three'] as const).map((k) => ({
    name: t(`landing.amounts.rows.${k}`),
    formula: t(`about.howItCounts.${k}.formula`),
    example: t(`about.howItCounts.${k}.example`),
    use: t(`landing.amounts.uses.${k}`)
  }))
)

// "What the app shows": a static sample month and one subscription's panel,
// labelled as examples. December 2026 starts on a Tuesday.
const SAMPLE_CHARGES: Record<
  number,
  { service: string; amount: number; trial?: boolean }[]
> = {
  2: [{ service: 'NYTimes', amount: 400 }],
  4: [{ service: 'Lightroom', amount: 1199, trial: true }],
  9: [{ service: 'NYTimes', amount: 400 }],
  14: [{ service: 'Netflix', amount: 2199 }],
  16: [{ service: 'NYTimes', amount: 400 }],
  21: [{ service: 'Spotify', amount: 850 }],
  23: [{ service: 'NYTimes', amount: 400 }],
  28: [{ service: 'iCloud+', amount: 299 }],
  30: [{ service: 'NYTimes', amount: 400 }]
}
const sampleWeekdays = computed(() => {
  const fmt = new Intl.DateTimeFormat(locale.value, { weekday: 'narrow' })
  // 2026-11-30 is a Monday.
  return Array.from({ length: 7 }, (_, i) =>
    fmt.format(new Date(2026, 10, 30 + i))
  )
})
const sampleCells = [
  { day: 30, inMonth: false },
  ...Array.from({ length: 31 }, (_, i) => ({ day: i + 1, inMonth: true })),
  { day: 1, inMonth: false },
  { day: 2, inMonth: false },
  { day: 3, inMonth: false }
].map((c, i) => ({
  ...c,
  key: i,
  charges: c.inMonth ? (SAMPLE_CHARGES[c.day] ?? []) : []
}))
const sampleTotal = Object.values(SAMPLE_CHARGES)
  .flat()
  .reduce((n, c) => n + c.amount, 0)

const samplePanel = computed(() => [
  {
    label: t('subscriptions.table.amount'),
    value: `${money(2199)} / ${t('cycle.unit.month', 1)}`
  },
  { label: t('subscription.detail.perYear'), value: money(26388) },
  { label: t('subscription.detail.next'), value: shortDate('2026-12-14') },
  {
    label: t('subscription.detail.shared'),
    value: t('subscription.detail.sharedNo')
  }
])
const samplePrices = computed(() => [
  {
    amount: money(2199),
    range: t('landing.app.priceSince', { date: shortMonth('2026-03-01') }),
    current: true
  },
  {
    amount: money(1799),
    range: `${shortMonth('2024-06-01')} – ${shortMonth('2026-02-01')}`
  },
  {
    amount: money(1399),
    range: `${shortMonth('2024-01-01')} – ${shortMonth('2024-05-01')}`
  }
])
function shortMonth(iso: string): string {
  return new Intl.DateTimeFormat(locale.value, {
    month: 'short',
    year: 'numeric'
  }).format(new Date(iso))
}

// Plain questions, each with a short factual answer.
const faq = computed(() =>
  (
    [
      'bank',
      'signIn',
      'trial',
      'shared',
      'cancel',
      'devices',
      'oneOff'
    ] as const
  ).map((k) => ({
    value: k,
    label: t(`landing.faq.${k}.q`),
    content: t(`landing.faq.${k}.a`)
  }))
)
</script>

<template>
  <div>
    <!-- Intro + an example of the list -->
    <UContainer
      class="flex flex-wrap items-center gap-14 py-16 md:py-20"
      as="section"
    >
      <div class="flex min-w-0 flex-[1_1_26rem] flex-col gap-5">
        <h1
          class="font-title text-4xl leading-tight font-bold tracking-tight text-balance text-highlighted md:text-[2.75rem]"
        >
          {{ $t('landing.hero.title') }}
        </h1>
        <p class="leading-relaxed text-muted">
          {{ $t('landing.hero.body') }}
        </p>
        <div class="flex flex-wrap gap-2.5">
          <UButton
            v-if="loggedIn"
            :to="localePath('/dashboard')"
            size="lg"
            trailing-icon="i-lucide-arrow-right"
            :label="$t('front.nav.openDashboard')"
          />
          <UButton
            v-else
            :to="localePath('/signup')"
            size="lg"
            :label="$t('front.nav.createAccount')"
          />
          <UButton
            to="#how-it-works"
            size="lg"
            color="neutral"
            variant="outline"
            :label="$t('landing.hero.secondary')"
          />
        </div>
        <!-- <ul class="flex flex-wrap gap-x-5 gap-y-1 text-sm text-muted">
          <li>{{ $t('landing.hero.facts.bank') }}</li>
          <li>{{ $t('landing.hero.facts.signIn') }}</li>
          <li>{{ $t('landing.hero.facts.languages') }}</li>
        </ul> -->
      </div>

      <figure
        class="m-0 flex min-w-0 flex-[1_1_28rem] flex-col gap-3 rounded-2xl border border-default bg-muted/50 p-5"
      >
        <figcaption class="flex justify-between text-[13px] text-muted">
          <span>{{ $t('landing.preview.label') }}</span>
        </figcaption>
        <div class="overflow-x-auto rounded-lg bg-default">
          <table class="w-full min-w-104 border-collapse text-sm">
            <thead>
              <tr class="bg-muted/60 text-left text-xs text-muted">
                <th class="px-3 py-2.5 font-semibold">
                  {{ $t('subscription.table.service') }}
                </th>
                <th class="px-3 py-2.5 font-semibold">
                  {{ $t('subscription.table.billed') }}
                </th>
                <th class="px-3 py-2.5 text-right font-semibold">
                  {{ $t('subscription.table.perMonth') }}
                </th>
                <th class="px-3 py-2.5 font-semibold">
                  {{ $t('subscription.table.renews') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in preview"
                :key="row.service"
                class="border-t border-default"
              >
                <td class="px-3 py-2.5 font-medium">{{ row.service }}</td>
                <td class="px-3 py-2.5 text-muted">{{ row.billed }}</td>
                <td class="px-3 py-2.5 text-right font-numbers">
                  {{ money(row.perMonth) }}
                </td>
                <td class="px-3 py-2.5">{{ shortDate(row.next) }}</td>
              </tr>
              <tr
                class="border-t border-accented bg-primary-50 text-primary-800 dark:bg-primary-900 dark:text-primary-100"
              >
                <td class="px-3 py-2.5 font-semibold" colspan="2">
                  {{ $t('landing.preview.total') }}
                </td>
                <td class="px-3 py-2.5 text-right font-numbers font-medium">
                  {{ money(previewTotal) }}
                </td>
                <td />
              </tr>
            </tbody>
          </table>
        </div>
      </figure>
    </UContainer>

    <!-- How it works -->
    <section
      id="how-it-works"
      class="scroll-mt-16 border-t border-default bg-muted/40"
    >
      <UContainer class="flex flex-col gap-8 py-16">
        <h2 class="font-title text-2xl font-bold text-highlighted">
          {{ $t('landing.steps.title') }}
        </h2>
        <ol class="grid grid-cols-1 gap-4 md:grid-cols-3">
          <li
            v-for="step in steps"
            :key="step.n"
            class="flex flex-col gap-2 rounded-xl border border-default bg-default p-6"
          >
            <span
              class="grid size-8 place-items-center rounded-lg bg-primary-50 font-numbers text-primary-800 dark:bg-primary-900 dark:text-primary-100"
            >
              {{ step.n }}
            </span>
            <h3 class="font-semibold text-highlighted">{{ step.title }}</h3>
            <p class="text-[15px] leading-relaxed text-muted">
              {{ step.body }}
            </p>
          </li>
        </ol>
      </UContainer>
    </section>

    <!-- The three amounts, as a plain table -->
    <section id="calculations" class="scroll-mt-16 border-t border-default">
      <UContainer class="flex flex-col gap-6 py-16">
        <div class="flex max-w-2xl flex-col gap-2">
          <h2 class="font-title text-2xl font-bold text-highlighted">
            {{ $t('landing.amounts.title') }}
          </h2>
          <p class="leading-relaxed text-muted">
            {{ $t('landing.amounts.intro') }}
          </p>
        </div>
        <div class="overflow-x-auto rounded-xl border border-default">
          <table class="w-full min-w-160 border-collapse text-[15px]">
            <thead>
              <tr class="bg-muted/60 text-left text-[13px] text-muted">
                <th class="px-4 py-3 font-semibold">
                  {{ $t('landing.amounts.cols.amount') }}
                </th>
                <th class="px-4 py-3 font-semibold">
                  {{ $t('landing.amounts.cols.calculation') }}
                </th>
                <th class="px-4 py-3 font-semibold">
                  {{ $t('landing.amounts.cols.example') }}
                </th>
                <th class="px-4 py-3 font-semibold">
                  {{ $t('landing.amounts.cols.use') }}
                </th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="row in amounts"
                :key="row.name"
                class="border-t border-default"
              >
                <td class="px-4 py-3.5 font-semibold text-highlighted">
                  {{ row.name }}
                </td>
                <td class="px-4 py-3.5 font-numbers text-[13px]">
                  {{ row.formula }}
                </td>
                <td class="px-4 py-3.5 font-numbers text-sm text-primary">
                  {{ row.example }}
                </td>
                <td class="px-4 py-3.5 text-muted">{{ row.use }}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </UContainer>
    </section>

    <!-- What the app shows (static examples) -->
    <section id="app" class="scroll-mt-16 border-t border-default bg-muted/40">
      <UContainer class="flex flex-col gap-8 py-16">
        <h2 class="font-title text-2xl font-bold text-highlighted">
          {{ $t('landing.app.title') }}
        </h2>
        <div class="flex flex-wrap items-start gap-6">
          <!-- The month -->
          <figure class="m-0 flex min-w-0 flex-[3_1_30rem] flex-col gap-3">
            <div
              class="overflow-x-auto rounded-xl border border-default bg-default"
            >
              <div class="grid min-w-120 grid-cols-7" aria-hidden="true">
                <div
                  v-for="(w, i) in sampleWeekdays"
                  :key="i"
                  class="border-b border-default px-2 py-2 text-xs font-semibold text-muted"
                >
                  {{ w }}
                </div>
                <div
                  v-for="(cell, i) in sampleCells"
                  :key="cell.key"
                  class="flex min-h-15 flex-col gap-1 border-b border-muted p-1.5"
                  :class="[
                    (i + 1) % 7 === 0 ? '' : 'border-r',
                    cell.inMonth ? '' : 'bg-muted/50'
                  ]"
                >
                  <span
                    class="text-[11px]"
                    :class="cell.inMonth ? 'text-toned' : 'text-dimmed'"
                  >
                    {{ cell.day }}
                  </span>
                  <span
                    v-for="c in cell.charges"
                    :key="c.service"
                    class="flex flex-col rounded px-1 py-0.5 text-[10px] leading-tight"
                    :class="
                      c.trial
                        ? 'bg-warning/10 text-warning'
                        : 'bg-primary-50 text-primary-800 dark:bg-primary-900 dark:text-primary-100'
                    "
                  >
                    <span class="truncate">{{ c.service }}</span>
                    <span class="font-numbers">{{ money(c.amount) }}</span>
                  </span>
                </div>
              </div>
            </div>
            <figcaption
              class="flex flex-wrap justify-between gap-2 text-sm text-muted"
            >
              <span>{{ $t('landing.app.calendarCaption') }}</span>
              <span>
                {{
                  $t('landing.app.monthTotal', { amount: money(sampleTotal) })
                }}
              </span>
            </figcaption>
          </figure>

          <!-- One subscription -->
          <figure class="m-0 flex min-w-0 flex-[2_1_20rem] flex-col gap-3">
            <div
              class="flex flex-col gap-4 rounded-xl border border-default bg-default p-5"
              aria-hidden="true"
            >
              <div>
                <p class="font-title text-lg font-bold text-highlighted">
                  Netflix
                </p>
                <p class="text-[13px] text-muted">
                  {{ $t('landing.app.sampleDescription') }}
                </p>
              </div>
              <dl class="flex flex-col text-sm">
                <div
                  v-for="row in samplePanel"
                  :key="row.label"
                  class="flex justify-between gap-4 border-t border-muted py-2"
                >
                  <dt class="text-muted">{{ row.label }}</dt>
                  <dd class="font-numbers">{{ row.value }}</dd>
                </div>
              </dl>
              <ol class="flex flex-col gap-1.5">
                <li
                  v-for="p in samplePrices"
                  :key="p.range"
                  class="flex justify-between gap-3 rounded-lg px-3 py-1.5 text-sm"
                  :class="
                    p.current
                      ? 'bg-primary-50 text-primary-800 dark:bg-primary-900 dark:text-primary-100'
                      : 'bg-muted/60'
                  "
                >
                  <span>{{ p.range }}</span>
                  <span class="font-numbers">{{ p.amount }}</span>
                </li>
              </ol>
            </div>
            <figcaption class="text-sm text-muted">
              {{ $t('landing.app.panelCaption') }}
            </figcaption>
          </figure>
        </div>
        <p class="text-[13px] text-dimmed">
          {{ $t('landing.app.note') }}
        </p>
      </UContainer>
    </section>

    <!-- Frequent questions -->
    <section id="faq" class="scroll-mt-16 border-t border-default">
      <UContainer class="flex flex-col gap-6 py-16">
        <h2 class="font-title text-2xl font-bold text-highlighted">
          {{ $t('landing.faq.title') }}
        </h2>
        <UAccordion
          :items="faq"
          type="multiple"
          class="max-w-3xl"
          :ui="{
            trigger: 'py-4 text-base font-medium text-highlighted',
            body: 'pb-4 text-[15px] leading-relaxed text-muted'
          }"
        />
      </UContainer>
    </section>

    <!-- Closing (only for visitors who aren't signed in) -->
    <section v-if="!loggedIn" class="border-t border-default bg-muted/40">
      <UContainer
        class="flex flex-wrap items-center justify-between gap-6 py-14"
      >
        <div class="flex flex-col gap-1">
          <h2 class="font-title text-xl font-bold text-highlighted">
            {{ $t('landing.closing.title') }}
          </h2>
          <p class="text-muted">
            {{ $t('landing.closing.signInPrompt') }}
            <ULink
              :to="localePath('/login')"
              class="text-primary underline-offset-4 hover:underline"
            >
              {{ $t('front.nav.signIn') }}
            </ULink>
          </p>
        </div>
        <UButton
          :to="localePath('/signup')"
          size="lg"
          :label="$t('front.nav.createAccount')"
        />
      </UContainer>
    </section>
  </div>
</template>
