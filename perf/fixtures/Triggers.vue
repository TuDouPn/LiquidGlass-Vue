<script setup>
import { ref } from 'vue'
import {
  GlassActionButton, GlassButton, GlassCheckbox, GlassDialog, GlassDropdownMenu, GlassMenu,
  GlassMenuContent, GlassMenuItem, GlassMenuTrigger, GlassPopover, GlassSearch, GlassSelect,
} from '../../src/components'

const params = new URLSearchParams(location.search)
const dialog = params.has('dialog')
const message = params.get('message')
const open = ref(true)
const selected = ref('notes')
const checked = ref(false)
const items = [{ value: 'notes', label: 'Notes' }, { value: 'music', label: 'Music' }]
</script>

<template>
  <GlassDialog v-if="message" v-model="open" title="Review" :description="message" :alert="params.has('alert')"
    cancel-label="Cancel" confirm-label="Confirm" />
  <component v-else :is="dialog ? GlassDialog : 'main'" v-bind="dialog ? { modelValue: true, title: 'Controls' } : {}">
    <div id="triggers" :style="{ scale: params.get('scale') }" style="display:grid; justify-items:start; gap:14px; width:320px">
      <GlassButton>Button</GlassButton>
      <GlassActionButton label="Action" />
      <GlassSelect v-model="selected" label="Select" :options="items" />
      <GlassDropdownMenu label="Dropdown" :items="items" />
      <GlassPopover label="Popover">Details</GlassPopover>
      <GlassMenu label="Menu" :items="items" />
      <GlassMenu>
        <GlassMenuTrigger>Menu trigger</GlassMenuTrigger>
        <GlassMenuContent><GlassMenuItem>First</GlassMenuItem></GlassMenuContent>
      </GlassMenu>
      <GlassCheckbox v-model="checked" label="Checkbox" />
      <GlassSearch label="Search" :items="items" />
    </div>
  </component>
</template>
