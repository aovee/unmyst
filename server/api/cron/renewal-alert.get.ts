// Called once a day by the `renewal-alert` Vercel schedule (vercel.json).
//
// This is a public route (Nuxt builds the whole server into one function, so a
// private schedule target isn't possible), so it only runs with the shared
// secret: Vercel sends `Authorization: Bearer $CRON_SECRET` on every scheduled
// call. Set CRON_SECRET in the Vercel project (NUXT_CRON_SECRET also works).
//
// The logic lives in server/utils/renewal-alert.ts.

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  const secret = config.cronSecret || process.env.CRON_SECRET

  if (!secret || getHeader(event, 'authorization') !== `Bearer ${secret}`) {
    throw createError({ statusCode: 401, statusMessage: 'Unauthorized' })
  }

  const resendKey = config.resendKey || process.env.RESEND_KEY
  const from = config.emailFrom || process.env.RESEND_EMAIL_FROM
  if (!resendKey || !from) {
    throw createError({
      statusCode: 500,
      statusMessage: 'Email sending is not configured'
    })
  }

  const result = await runRenewalAlerts({
    siteUrl: config.public.siteUrl,
    resendKey,
    from
  })
  console.log('renewal-alert', result)
  return result
})
