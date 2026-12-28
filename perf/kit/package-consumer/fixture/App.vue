<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  GlassAccordion, GlassButton, GlassCard, GlassSelect, GlassSlider,
  GlassSurfaceProvider, type GlassSurface,
} from '@thegw/liquidglass-vue'

const surface: GlassSurface = 'hybrid'
const value = ref(40)
const option = ref<string | null>('one')
const options = [{ value: 'one', label: 'Alpha', note: 'First' }, { value: 'two', label: 'Beta', note: 'Second' }]
const items = [{ value: 'first', title: 'Panel', content: 'Open content' }]
const tint = computed(() => 1 - value.value / 100)
</script>

<template>
  <main>
    <GlassSurfaceProvider :surface="surface">
      <GlassButton id="inc" @click="value++">Count {{ value }}</GlassButton>
      <GlassCard class="demo" surface="liquid" :tint="tint" :blur="3 * tint">
        <GlassSlider v-model="value" label="Opacity" :max="100" />
      </GlassCard>
      <GlassSelect v-model="option" :options="options" label="Choice">
        <template #option="{ option: item }"><span :title="item.note.toUpperCase()">{{ item.label }}</span></template>
      </GlassSelect>
      <GlassAccordion :items="items" />
    </GlassSurfaceProvider>
    <output>{{ value }}-{{ option }}</output>
  </main>
</template>

<style scoped>
main { display: grid; margin: 30px auto; max-width: 304px; justify-items: start; gap: 32px; }
.demo { width: 300px; padding: 16px; box-sizing: border-box; }
</style>
