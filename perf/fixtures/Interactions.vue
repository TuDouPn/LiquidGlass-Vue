<script setup>
import { reactive } from 'vue'
import { GlassActionButton, GlassButton, GlassDateReel, GlassProgress, GlassSearch, GlassSheet, GlassSlideToConfirm, GlassSlider, GlassTabBar } from '../../src/components'

const sheetOnly = new URLSearchParams(location.search).has('sheet')
const state = window.controls = reactive({
  integer: 5, decimal: 0, time: '09:00', disabled: false, confirmations: 0,
  progress: null, total: 128, intensity: 2, caption: true, progressTint: undefined, refraction: undefined, shape: 'linear',
  destination: 'notes', navigations: 0, barTint: 0, barMode: undefined, showIcons: true,
  reset: 0, changes: 0, errors: 0, query: '', selections: 0,
  sheet: false, snap: 0.6, locked: false, opened: false, showClose: undefined, tempo: undefined, speed: undefined,
})
const action = () => new Promise((resolve, reject) => { window.pendingAction = { resolve, reject } })
const select = () => new Promise(resolve => { window.finishSelection = resolve })
const items = [{ value: 'notes', label: 'Notes' }, { value: 'music', label: 'Music' }]
</script>

<template>
  <main v-if="!sheetOnly" style="display:grid; gap:20px; width:360px">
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
    <GlassProgress :label="state.caption ? 'Download' : undefined" aria-label="Download"
      :tint="state.progressTint" :refraction="state.refraction" :shape="state.shape"
      style="background:repeating-linear-gradient(115deg, #fff 0 9px, #222 9px 16px)"
      :show-value="state.caption" :value="state.progress" :max="state.total" :liquid-intensity="state.intensity" />
    <div data-glass-snapshot-root style="position:fixed; inset:auto 0 0; height:88px">
      <div aria-hidden="true" style="position:absolute; bottom:12px; left:calc(50% + 15px); width:30px; height:64px; background:#f90"></div>
      <GlassTabBar id="navigation" v-model="state.destination" :mode="state.barMode" :tint="state.barTint" :blur="0"
        :items="[...items, { value: 'offline', label: 'Offline', disabled: true }]"
        @update:model-value="state.navigations++">
        <template v-if="state.showIcons" #icon><svg width="20" height="20"><circle cx="10" cy="10" r="7" fill="currentColor" /></svg></template>
      </GlassTabBar>
    </div>
  </main>
  <button id="open-sheet" style="position:fixed; top:8px; right:8px" @click="state.sheet = true">Open sheet</button>
  <GlassSheet v-model="state.sheet" v-model:snap="state.snap" :snap-points="[0.9, 0.3, 0.6, 0.3]"
    :tempo="state.tempo" :speed="state.speed" :show-close="state.showClose"
    :draggable="!state.locked" :dismissible="!state.locked" title="Queue" @open-change-complete="state.opened = $event">
    <div v-for="i in 40" :key="i" style="height:48px">{{ i }}</div>
    <template #footer><GlassButton id="sheet-done" :tint="0" @click="state.sheet = false">Done</GlassButton></template>
  </GlassSheet>
</template>
