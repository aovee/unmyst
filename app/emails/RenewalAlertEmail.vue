<script setup lang="ts">
import { computed } from 'vue'
// Reminder sent before upcoming charges: trials that turn paid on their own and
// long-cycle renewals (yearly, or every 3+ months). One email per person per
// run, listing every charge that needs a heads-up. The server builds the rows
// (server/utils/renewal-alert.ts); this template only lays them out.
//
// Same table-based E-components and inline styles as MagicLinkEmail, so it
// renders the same across Gmail, Outlook and Apple Mail.
interface Item {
  service: string
  /** Formatted charge date, e.g. "Dec 4, 2026". */
  date: string
  /** Formatted amount, your share, e.g. "€11.99". */
  amount: string
  /** Why it's listed, e.g. "Free trial ends, then charged automatically". */
  reason: string
}

interface Props {
  heading?: string
  intro?: string
  items?: Item[]
  buttonLabel?: string
  url?: string
  host?: string
}

const props = withDefaults(defineProps<Props>(), {
  heading: 'Upcoming charges',
  intro: 'These subscriptions will be charged in the next few days.',
  items: () => [
    {
      service: 'Lightroom',
      date: 'Dec 4, 2026',
      amount: '€11.99',
      reason: 'Free trial ends, then charged automatically'
    },
    {
      service: 'YouTube Premium',
      date: 'Jan 3, 2027',
      amount: '€131.88',
      reason: 'Yearly renewal'
    }
  ],
  buttonLabel: 'Open Unmyst',
  url: 'https://unmyst.app/dashboard',
  host: 'unmyst.app'
})

const APP_NAME = 'Unmyst'
const BRAND = '#41aea6'

const logoSrc = computed(
  () => `${new URL(props.url).origin}/unmyst-lockup-light.png`
)

const main = {
  margin: '0',
  padding: '0',
  background: '#f4f4f5',
  fontFamily:
    "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif"
}
const card = {
  maxWidth: '520px',
  background: '#ffffff',
  borderRadius: '12px',
  padding: '40px',
  border: '1px solid #e4e4e7'
}
const headingStyle = {
  fontSize: '18px',
  fontWeight: '600',
  color: '#18181b',
  margin: '20px 0 12px'
}
const introStyle = {
  fontSize: '14px',
  lineHeight: '22px',
  color: '#52525b',
  margin: '0 0 16px'
}
const rowStyle = { borderTop: '1px solid #f4f4f5' }
const serviceStyle = {
  fontSize: '14px',
  fontWeight: '600',
  color: '#18181b',
  margin: '12px 0 2px'
}
const reasonStyle = {
  fontSize: '13px',
  lineHeight: '18px',
  color: '#71717a',
  margin: '0 0 12px'
}
const amountStyle = {
  fontSize: '14px',
  fontWeight: '600',
  color: '#18181b',
  margin: '12px 0 2px',
  textAlign: 'right' as const
}
const dateStyle = {
  fontSize: '13px',
  color: '#71717a',
  margin: '0 0 12px',
  textAlign: 'right' as const
}
const buttonStyle = {
  background: BRAND,
  color: '#ffffff',
  fontSize: '14px',
  fontWeight: '600',
  borderRadius: '8px',
  padding: '12px 24px'
}
const footerStyle = { fontSize: '12px', color: '#a1a1aa', margin: '24px 0 0' }
</script>

<template>
  <EHtml lang="en">
    <EHead />
    <EPreview>{{ intro }}</EPreview>
    <EBody :style="main">
      <ESection style="padding: 32px 0">
        <EContainer :style="card">
          <EImg :src="logoSrc" :alt="APP_NAME" height="50" />

          <EHeading :style="headingStyle">
            {{ heading }}
          </EHeading>

          <EText :style="introStyle">
            {{ intro }}
          </EText>

          <ERow v-for="item in items" :key="item.service" :style="rowStyle">
            <EColumn>
              <EText :style="serviceStyle">{{ item.service }}</EText>
              <EText :style="reasonStyle">{{ item.reason }}</EText>
            </EColumn>
            <EColumn style="width: 140px">
              <EText :style="amountStyle">{{ item.amount }}</EText>
              <EText :style="dateStyle">{{ item.date }}</EText>
            </EColumn>
          </ERow>

          <ESection style="padding-top: 20px">
            <EButton :href="url" :style="buttonStyle">
              {{ buttonLabel }}
            </EButton>
          </ESection>

          <EText :style="footerStyle">
            Unmyst doesn't charge or cancel anything: these dates come from what
            you entered. Sent for {{ host }}.
          </EText>
        </EContainer>
      </ESection>
    </EBody>
  </EHtml>
</template>
