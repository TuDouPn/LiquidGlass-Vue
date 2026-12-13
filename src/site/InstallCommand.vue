<script setup lang="ts">
import { t } from './locale'
import { ref } from 'vue'
import CodeBlock from './CodeBlock.vue'
import { installCommands } from './install'

withDefaults(defineProps<{ highlight?: boolean }>(), { highlight: true })

const manager = ref<keyof typeof installCommands>('npm')
</script>

<template>
  <CodeBlock class="install-command" :language="highlight ? 'shellscript' : 'text'" :code="installCommands[manager]" icon-only>
    <template #heading>
      <div class="install-managers" role="group" :aria-label="t('包管理器', 'Package manager')">
        <button v-for="(_, option) in installCommands" :key="option" type="button"
          :aria-pressed="manager === option" @click="manager = option">{{ option }}</button>
      </div>
    </template>
  </CodeBlock>
</template>
