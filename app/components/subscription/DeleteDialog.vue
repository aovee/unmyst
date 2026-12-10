<script setup lang="ts">
import type { Subscription } from '~~/server/db/schema'

const props = defineProps<{ subscription: Subscription }>()
const emit = defineEmits<{ deleted: [] }>()
const open = defineModel<boolean>('open', { default: false })
const toast = useToast()
const { t } = useI18n()

const deleting = ref(false)

async function confirm() {
  deleting.value = true
  try {
    await $fetch(`/api/subscriptions/${props.subscription.id}`, {
      method: 'DELETE'
    })
    toast.add({ title: t('subscription.delete.success'), color: 'success' })
    open.value = false
    emit('deleted')
  } catch {
    toast.add({ title: t('subscription.delete.error'), color: 'error' })
  } finally {
    deleting.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="open"
    :title="$t('subscription.delete.title', { service: subscription.service })"
    :description="$t('subscription.delete.description')"
  >
    <template #footer>
      <div class="flex w-full justify-end gap-2">
        <UButton color="neutral" variant="outline" @click="open = false">
          {{ $t('common.cancel') }}
        </UButton>
        <UButton
          color="error"
          icon="i-lucide-trash-2"
          :loading="deleting"
          @click="confirm"
        >
          {{ $t('subscription.delete.confirm') }}
        </UButton>
      </div>
    </template>
  </UModal>
</template>
