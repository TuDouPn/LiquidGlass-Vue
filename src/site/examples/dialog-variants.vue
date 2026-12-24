<script setup lang="ts">
import { t } from '../locale'
import { GlassButton, GlassDialog, GlassInput } from '../../components'
import { ref } from 'vue'

const show = ref(false)
const showAlert = ref(false)
const note = ref('')
</script>

<template>
  <div class="flex flex-wrap justify-center gap-3">
    <GlassButton surface="hybrid" @click="show = true">{{ t('填写发布说明', 'Write release notes') }}</GlassButton>
    <GlassButton surface="hybrid" @click="showAlert = true">{{ t('确认丢弃', 'Confirm discard') }}</GlassButton>
    <GlassDialog v-model="show" :title="t('填写发布说明', 'Write release notes')" :description="t('填写这次发布的简短说明。', 'Add a brief note about this release.')"
      :confirm-label="t('完成', 'Done')" :cancel-label="t('取消', 'Cancel')">
      <GlassInput surface="hybrid" :clear-label="t('清空', 'Clear')" v-model="note" :label="t('发布说明', 'Release notes')" :placeholder="t('输入简短说明', 'Enter a brief note')" />
    </GlassDialog>
    <GlassDialog v-model="showAlert" alert :title="t('丢弃草稿？', 'Discard draft?')" :description="t('这是演示场景，不会删除你的文件。', 'This demo leaves your files intact.')"
      :confirm-label="t('确认', 'Confirm')" :cancel-label="t('返回', 'Back')" />
  </div>
</template>
