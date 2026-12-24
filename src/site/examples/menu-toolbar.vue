<script setup lang="ts">
import { Archive, BellOff, Ellipsis, MailOpen, Tag, Trash2 } from 'lucide-vue-next'
import {
  GlassButtonGroup, GlassButtonGroupItem, GlassMenu, GlassMenuContent, GlassMenuItem,
  GlassMenuSeparator, GlassMenuTrigger,
} from '../../components'
import { t } from '../locale'
</script>

<template>
  <GlassMenu surface="hybrid">
    <GlassButtonGroup :label="t('邮件操作', 'Message actions')">
      <GlassButtonGroupItem><Archive aria-hidden="true" /> {{ t('归档', 'Archive') }}</GlassButtonGroupItem>
      <GlassMenuTrigger as-child :aria-label="t('更多邮件操作', 'More message actions')">
        <GlassButtonGroupItem class="px-0!"><Ellipsis aria-hidden="true" /></GlassButtonGroupItem>
      </GlassMenuTrigger>
    </GlassButtonGroup>
    <GlassMenuContent align="end">
      <GlassMenuItem><MailOpen aria-hidden="true" /> {{ t('标为已读', 'Mark as read') }}</GlassMenuItem>
      <GlassMenuItem><Tag aria-hidden="true" /> {{ t('添加标签', 'Add label') }}</GlassMenuItem>
      <GlassMenuItem><BellOff aria-hidden="true" /> {{ t('将会话静音', 'Mute thread') }}</GlassMenuItem>
      <GlassMenuSeparator />
      <GlassMenuItem destructive><Trash2 aria-hidden="true" /> {{ t('删除', 'Delete') }}</GlassMenuItem>
    </GlassMenuContent>
  </GlassMenu>
</template>
