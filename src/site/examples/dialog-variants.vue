<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassDialog, GlassDialogClose, GlassDialogFooter, GlassInput } from '../../components'
import { ref } from 'vue'

const show = ref(false)
const showAlert = ref(false)
const note = ref('')
const status = ref('')

async function save() {
  const text = note.value.trim()
  await new Promise(resolve => setTimeout(resolve, 800))
  if (!text) throw new Error('Empty note')
  status.value = t('已在本示例中保存', 'Saved in this example')
}

function discard() {
  note.value = ''
  status.value = t('已清空示例草稿', 'Demo draft cleared')
}
</script>

<template>
  <div class="flex flex-wrap justify-center gap-3">
    <GlassButton surface="hybrid" @click="status = ''; show = true">{{ t('填写发布说明', 'Write release notes') }}</GlassButton>
    <GlassButton surface="hybrid" @click="status = ''; showAlert = true">{{ t('草稿操作', 'Draft actions') }}</GlassButton>
    <p v-if="status" role="status" class="w-full text-center">{{ status }}</p>
    <GlassDialog v-model="show" :title="t('填写发布说明', 'Write release notes')"
      :description="t('留空保存可体验失败重试。内容只保留在当前示例中。', 'Try saving an empty note to see how retry works. This example keeps your text locally.')"
      :confirm-action="save" :confirm-label="t('保存发布说明并关闭', 'Save release notes')" :cancel-label="t('取消', 'Cancel')"
      :pending-label="t('正在保存…', 'Saving…')" :error-label="t('请先填写发布说明，再试一次。', 'Enter a release note and try again.')">
      <template #default="{ pending }">
        <GlassInput surface="hybrid" class="w-full" :clear-label="t('清空', 'Clear')" v-model="note" :read-only="pending"
          :label="t('发布说明', 'Release notes')" :placeholder="t('输入简短说明', 'Enter a brief note')" />
      </template>
    </GlassDialog>
    <GlassDialog v-model="showAlert" alert :title="t('如何处理草稿？', 'What about your draft?')"
      :description="t('丢弃只会清空本示例的发布说明。', 'Discarding only clears the release notes in this example.')">
      <template #actions>
        <GlassDialogFooter>
          <GlassDialogClose>{{ t('取消', 'Cancel') }}</GlassDialogClose>
          <GlassDialogClose variant="destructive" :action="discard">{{ t('丢弃草稿', 'Discard draft') }}</GlassDialogClose>
          <GlassDialogClose variant="solid" @action="status = t('已保留示例草稿', 'Demo draft kept')">{{ t('保留草稿', 'Keep draft') }}</GlassDialogClose>
        </GlassDialogFooter>
      </template>
    </GlassDialog>
  </div>
</template>
