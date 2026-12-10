<script setup lang="ts">
import { GlassButton, GlassDialog, GlassInput } from '../../components'
import { ref } from 'vue'

const show = ref(false)
const showAlert = ref(false)
const note = ref('')
</script>

<template>
  <div class="flex flex-wrap justify-center gap-3">
    <GlassButton @click="show = true">填写发布说明</GlassButton>
    <GlassButton @click="showAlert = true">确认丢弃</GlassButton>
    <GlassDialog v-model="show" title="填写发布说明" description="填写这次发布的简短说明。"
      confirm-label="完成" cancel-label="取消">
      <GlassInput v-model="note" label="发布说明" placeholder="输入简短说明" />
    </GlassDialog>
    <GlassDialog v-model="showAlert" alert title="丢弃草稿？" description="这是演示场景，不会删除你的文件。"
      confirm-label="确认" cancel-label="返回" />
  </div>
</template>
