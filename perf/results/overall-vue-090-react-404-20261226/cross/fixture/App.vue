<script setup>
import {ref} from 'vue'
import {kind,opts,items,note,start,effect} from './shared'
import GlassSlider from '@glass/GlassSlider.vue'
import GlassSwitch from '@glass/GlassSwitch.vue'
import GlassCheckbox from '@glass/GlassCheckbox.vue'
import GlassTabs from '@glass/GlassTabs.vue'
import GlassSelect from '@glass/GlassSelect.vue'
import GlassButton from '@glass/GlassButton.vue'
import GlassCard from '@glass/GlassCard.vue'
import GlassTabBar from '@glass/GlassTabBar.vue'
import {sweepPage} from '@glass/upstream/glass-sweep'
import {gatherPage} from '@glass/upstream/glass-gather'
const v=ref(start),update=x=>{v.value=note(x)}
</script>
<template>
<GlassSlider v-if="kind==='slider'" :model-value="v" @update:model-value="update" label="Brightness" :show-value="false"/>
<GlassSwitch v-else-if="kind==='switch'" :model-value="v" @update:model-value="update" label="Notifications"/>
<template v-else-if="kind==='many'"><GlassSwitch v-for="i in 10" :key="i" :model-value="v" @update:model-value="update" label="Notifications"/></template>
<GlassCheckbox v-else-if="kind==='checkbox'" :model-value="v" @update:model-value="update" label="Remember"/>
<GlassTabs v-else-if="kind==='tabs'" surface="hybrid" :model-value="v" @update:model-value="update" :options="opts" label="Period"/>
<GlassTabBar v-else-if="kind==='bar'" surface="hybrid" :model-value="v" @update:model-value="update" :items="opts" label="Period" inline style="width:350px"><template #icon><svg viewBox="0 0 24 24" width="28" height="28"><circle cx="12" cy="12" r="8" fill="currentColor"/></svg></template></GlassTabBar>
<GlassSelect v-else-if="kind.startsWith('select')" surface="hybrid" :model-value="v" @update:model-value="update" :options="items" label="City"/>
<GlassButton v-else-if="kind==='button'" surface="hybrid" size="lg" @click="note('clicked')">Open</GlassButton>
<template v-else-if="kind==='cards'"><GlassCard v-for="i in 24" :key="i" surface="hybrid">Card {{i}}</GlassCard></template>
<button v-else @click="effect(sweepPage,gatherPage)">Run</button>
</template>
