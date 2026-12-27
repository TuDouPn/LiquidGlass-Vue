<script setup>
import { ref } from 'vue'
import GlassButton from '../../../src/components/GlassButton.vue'
import GlassSelect from '../../../src/components/GlassSelect.vue'

const props = defineProps(['kind', 'surface'])
const city = ref('1')
const options = Array.from({ length: Number(props.kind.slice(6)) || 8 }, (_, i) => ({
  label: 'City ' + (i + 1), value: String(i + 1),
}))
function record(value) {
  window.actions.push(value)
  city.value = value
}
</script>

<template>
  <GlassButton v-if="kind === 'button'" :surface="surface" size="lg" @click="record('clicked')">Open</GlassButton>
  <GlassSelect v-else :surface="surface" :model-value="city" label="City" :options="options" @update:model-value="record" />
</template>
