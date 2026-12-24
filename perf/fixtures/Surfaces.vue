<script setup>
import { reactive } from 'vue'
import { GlassActionButton, GlassButton, GlassButtonGroup, GlassCard, GlassSelect, GlassSurfaceProvider, GlassSwitch, getGlassEngine } from '../../src/components'

const state = window.sample = reactive({ disabled: false, checked: false, submits: 0, calls: 0, surface: 'hybrid', value: null })
const action = () => new Promise(resolve => { state.calls++; window.complete = resolve })
const options = [
  { value: 'a', label: 'Café', group: 'First' },
  { value: 'b', label: 'B', group: 'Second' },
]
const engine = getGlassEngine()
const views = new Map()
const lenses = new Map()
window.glassOf = id => {
  const lens = lenses.get(id)
  if (!lens) return null
  if (!lens.refraction) return 'tinted'
  if (!lens.face) return 'liquid'
  return lens.face.follow || lens.face.kitLight != null ? 'hybrid' : 'frosted'
}
if (engine) {
  const add = engine.add
  engine.add = view => {
    const id = view.canvas.parentElement.id
    if (view.canvas.parentElement.hasAttribute('data-glass-popup')) window.panelView = view
    views.set(id, view)
    if (id) {
      const draw = view.lens
      view.lens = refresh => {
        const lens = draw(refresh)
        lenses.set(id, lens)
        return lens
      }
    }
    add(view)
  }
}
window.neighbors = id => views.get(id)?.near?.map(node => node.id) ?? []
</script>

<template>
  <GlassSurfaceProvider :surface="state.surface">
    <form @submit.prevent="state.submits++">
      <GlassActionButton type="submit" :action="action" label="Save" />
    </form>
    <GlassSwitch v-model="state.checked" :disabled="state.disabled" label="Enabled" />
    <GlassSelect v-model="state.value" :surface="state.surface" label="Item" :options="options" search="Search" empty="Nothing found" />
    <GlassCard id="panel" style="height:80px">Adaptive card</GlassCard>
    <GlassButton style="margin-top: 30vh" id="local" surface="frosted">Local</GlassButton>
    <GlassButtonGroup id="group" class="bg-emerald-700 text-white" label="Tools" :options="options" />
    <div style="background:#111"><GlassCard id="dark-card">Dark</GlassCard></div>
  </GlassSurfaceProvider>
  <GlassCard id="default-card">Default</GlassCard>
  <GlassButton id="custom" :tint="0.5">Custom</GlassButton>
  <GlassButton id="behind">Behind</GlassButton>
  <dialog>
    <div style="display:flex"><GlassButton id="left">Left</GlassButton><GlassButton id="right">Right</GlassButton></div>
  </dialog>
</template>

<style scoped>
form { margin-bottom: 30px }
dialog { border: 0; padding: 16px; margin: auto }
#behind { position: fixed; left: calc(50% - 96px); top: calc(50% - 24px) }
#behind, #left, #right { width: 96px; height: 48px }
</style>
