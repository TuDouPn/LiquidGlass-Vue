<script setup>
import { reactive } from 'vue'
import GlassSelect from '../../../src/components/GlassSelect.vue'
import GlassSearch from '../../../src/components/GlassSearch.vue'
import GlassInput from '../../../src/components/GlassInput.vue'

const state = window.fields = reactive({
  label: '', value: null, ariaLabel: undefined, compact: false, size: undefined,
  query: '', search: false, email: 'test@example.com', error: '', material: 'clear',
  remote: false, selected: '',
})
const options = [{ value: 'sh', label: 'Shanghai' }, { value: 'bj', label: 'Beijing' }]
const groups = options.map(item => ({ ...item, group: 'Cities' }))
const layers = [{ value: 'one', label: 'First', items: options }, { value: 'two', label: 'Second', items: options }]
const cities = [{ value: 'cities', label: 'Cities', search(query) {
  return new Promise(resolve => {
    window.reply = () => resolve(options.filter(item => item.label.startsWith(query)))
  })
} }]
</script>

<template>
  <GlassSelect v-model="state.value" :label="state.label" :aria-label="state.ariaLabel" :compact="state.compact"
    :size="state.size" :search="state.search ? 'Search' : undefined" :options="state.search ? groups : options"
    placeholder="Choose city" tempo="quick" />
  <GlassSearch v-model="state.query" label="Find" :size="state.size" :layers="state.remote ? cities : layers"
    :layers-after="0" tempo="quick" @select="state.selected = $event" />
  <GlassInput v-model="state.email" label="Email" type="email" autocomplete="email" :error="state.error"
    :material="state.material" :class="state.material === 'tinted' ? 'bg-black text-white' : ''">
    <template #start>@</template>
  </GlassInput>
</template>
