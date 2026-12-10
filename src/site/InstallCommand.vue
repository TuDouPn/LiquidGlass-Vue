<script setup lang="ts">
import { ref } from 'vue'
import CodeBlock from './CodeBlock.vue'
import { installCommands } from './install'

const manager = ref<keyof typeof installCommands>('npm')
</script>

<template>
  <CodeBlock class="install-command" language="shellscript" :code="installCommands[manager]" icon-only>
    <template #heading>
      <div class="install-managers" role="group" aria-label="包管理器">
        <button v-for="(_, option) in installCommands" :key="option" type="button"
          :aria-pressed="manager === option" @click="manager = option">{{ option }}</button>
      </div>
    </template>
  </CodeBlock>
</template>
