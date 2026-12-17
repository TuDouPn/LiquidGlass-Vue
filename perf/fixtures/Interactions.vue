<script setup>
import { reactive } from 'vue'
import { GlassActionButton, GlassDateReel, GlassSearch, GlassSlideToConfirm, GlassSlider, GlassTabBar } from '../../src/components'

const state = window.controls = reactive({
  integer: 5, decimal: 0, time: '09:00', disabled: false, confirmations: 0,
  destination: 'notes', navigations: 0, barTint: 0, barMode: undefined, showIcons: true,
  reset: 0, changes: 0, errors: 0, query: '', selections: 0,
})
const action = () => new Promise((resolve, reject) => { window.pendingAction = { resolve, reject } })
const select = () => new Promise(resolve => { window.finishSelection = resolve })
const items = [{ value: 'notes', label: 'Notes' }, { value: 'music', label: 'Music' }]
</script>

<template>
  <main style="display:grid; gap:20px; width:360px">
    <form>
      <div id="integer"><GlassSlider v-model="state.integer" name="integer" :min="1" :max="11" :step="2" /></div>
      <div id="decimal"><GlassSlider v-model="state.decimal" name="decimal" :max="1" :step="0.1" /></div>
    </form>
    <GlassDateReel v-model="state.time" mode="time" :minute-step="5" :hour-cycle="24" :intro="false" />
    <div id="action">
      <GlassActionButton :action="action" :reset-key="state.reset" @error="state.errors++"
        :sweep="{ from: 'center', change: () => state.changes++ }" />
    </div>
    <div id="confirm">
      <GlassSlideToConfirm :disabled="state.disabled" :shimmer="false" :on-confirm="() => state.confirmations++" />
    </div>
    <GlassSearch v-model="state.query" label="Search" :items="items" :on-action="select" @select="state.selections++" />
    <div data-glass-snapshot-root style="position:fixed; inset:auto 0 0; height:88px">
      <div aria-hidden="true" style="position:absolute; bottom:12px; left:calc(50% + 15px); width:30px; height:64px; background:#f90"></div>
      <GlassTabBar id="navigation" v-model="state.destination" :mode="state.barMode" :tint="state.barTint" :blur="0"
        :items="[...items, { value: 'offline', label: 'Offline', disabled: true }]"
        @update:model-value="state.navigations++">
        <template v-if="state.showIcons" #icon><svg width="20" height="20"><circle cx="10" cy="10" r="7" fill="currentColor" /></svg></template>
      </GlassTabBar>
    </div>
  </main>
</template>
