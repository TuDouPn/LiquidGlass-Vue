<script setup lang="ts">
import { t } from '../locale'
import { ArrowLeft, ArrowRight, Plus } from 'lucide-vue-next'
import { GlassButton } from '../../components'

const tints = [0, 0.25, 0.5, 0.75, 1]
const sizes = ['sm', 'md', 'lg', 'xl'] as const
</script>

<template>
  <dl class="grid w-full max-w-xl gap-y-5 px-2 py-3 sm:grid-cols-[7rem_1fr] sm:items-center">
    <dt><code>material</code></dt>
    <dd class="m-0 flex flex-wrap items-center gap-2.5">
      <GlassButton surface="hybrid" size="lg">{{ t('透明', 'Clear') }}</GlassButton>
      <GlassButton material="tinted" size="lg" class="bg-blue-700 text-white">{{ t('保存', 'Save') }}</GlassButton>
      <GlassButton material="tinted" size="lg" class="bg-rose-700 text-white">{{ t('删除', 'Delete') }}</GlassButton>
      <GlassButton material="tinted" size="lg" class="bg-neutral-100 text-neutral-900">{{ t('分享', 'Share') }}</GlassButton>
    </dd>
    <dt><code>tint</code></dt>
    <dd class="m-0 flex flex-wrap items-center gap-2.5">
      <span v-for="tint in tints" :key="tint" class="relative inline-grid min-h-16 place-items-center">
        <span aria-hidden="true" class="pointer-events-none absolute size-16 rounded-full bg-[#ff642f]"></span>
        <GlassButton surface="liquid" :tint="tint" :aria-label="t('色罩强度 ', 'Tint strength ') + tint">{{ tint }}</GlassButton>
      </span>
    </dd>
    <dt><code>size</code></dt>
    <dd class="m-0 flex flex-wrap items-center gap-2.5">
      <GlassButton v-for="size in sizes" :key="size" :size="size" material="tinted"
        class="bg-emerald-700 text-white">{{ size }}</GlassButton>
    </dd>
    <dt><code>icon</code></dt>
    <dd class="m-0 flex flex-wrap items-center gap-2.5">
      <GlassButton surface="hybrid" size="lg" icon-position="start">
        <template #icon><ArrowLeft aria-hidden="true" /></template>{{ t('返回', 'Back') }}
      </GlassButton>
      <GlassButton size="lg" material="tinted" class="bg-violet-700 text-white">
        {{ t('下一项', 'Next') }}<template #icon><ArrowRight aria-hidden="true" /></template>
      </GlassButton>
      <GlassButton size="lg" material="tinted" class="w-12 bg-amber-500 px-0! text-neutral-900" :aria-label="t('添加', 'Add')">
        <template #icon><Plus aria-hidden="true" /></template>
      </GlassButton>
    </dd>
    <dt><code>pull</code></dt>
    <dd class="m-0 flex flex-wrap items-center gap-2.5">
      <GlassButton size="lg" material="tinted" class="bg-neutral-950 text-white">{{ t('按住并拖动', 'Hold and drag') }}</GlassButton>
      <GlassButton surface="hybrid" size="lg" :pull="false">{{ t('保持原位', 'Stays in place') }}</GlassButton>
    </dd>
  </dl>
</template>
