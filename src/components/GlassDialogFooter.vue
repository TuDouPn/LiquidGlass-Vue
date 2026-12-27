<script setup lang="ts">
// Omitted means automatic. An explicit false requests one row.
withDefaults(defineProps<{ stack?: boolean }>(), { stack: undefined })
</script>

<template>
  <div class="glass-dialog-footer" :data-stack="stack"><slot /></div>
</template>

<style scoped>
.glass-dialog-footer {
  display: flex;
  flex-wrap: wrap-reverse;
  gap: 10px;
  margin-inline: -8px;
  flex-shrink: 0;
}
/* Two short labels share the row equally. If either needs over half,
   wrap both to full width, keeping the first (cancel) action below. */
.glass-dialog-footer > :deep(*) {
  box-sizing: border-box;
  flex: 1 0 max-content;
  min-width: calc(50% - 5px);
  max-width: 100%;
}
.glass-dialog-footer[data-stack="true"],
.glass-dialog-footer:not([data-stack]):has(> :nth-child(3)) {
  flex-flow: column-reverse nowrap;
}
.glass-dialog-footer[data-stack="false"] { flex-wrap: nowrap; }
.glass-dialog-footer[data-stack="false"] > :deep(*) { flex: 1 1 0; min-width: 0; }
</style>
