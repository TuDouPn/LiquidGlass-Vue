<script setup lang="ts">
import { ref } from 'vue'
import { Download, Ellipsis, FolderInput, Heart, Share2, Trash2 } from 'lucide-vue-next'
import {
  GlassMenu, GlassMenuContent, GlassMenuItem, GlassMenuSeparator,
  GlassMenuSub, GlassMenuSubContent, GlassMenuSubTrigger, GlassMenuTrigger, type GlassSurface,
} from '../../components'
import { t } from '../locale'

withDefaults(defineProps<{ quick?: boolean; surface?: GlassSurface }>(), { surface: 'hybrid', quick: false })
const action = ref('')
</script>

<template>
  <div class="grid min-h-64 place-content-center justify-items-center gap-5">
    <GlassMenu :surface="surface" :tempo="quick ? 'quick' : 'default'">
      <GlassMenuTrigger :aria-label="t('更多操作', 'More actions')" class="w-12 px-0">
        <Ellipsis aria-hidden="true" />
      </GlassMenuTrigger>
      <GlassMenuContent align="center">
        <GlassMenuItem @select="action = t('已保存到资料库', 'Saved to library')">
          <Heart aria-hidden="true" /> {{ t('保存到资料库', 'Save to library') }}
        </GlassMenuItem>
        <GlassMenuItem @select="action = t('已选择分享', 'Share selected')">
          <Share2 aria-hidden="true" /> {{ t('分享', 'Share') }}
        </GlassMenuItem>
        <GlassMenuItem @select="action = t('已选择下载', 'Download selected')">
          <Download aria-hidden="true" /> {{ t('下载', 'Download') }}
        </GlassMenuItem>
        <GlassMenuSub>
          <GlassMenuSubTrigger><FolderInput aria-hidden="true" /> {{ t('移动到', 'Move to') }}</GlassMenuSubTrigger>
          <GlassMenuSubContent>
            <GlassMenuItem @select="action = t('已移到收藏夹', 'Moved to favourites')">{{ t('收藏夹', 'Favourites') }}</GlassMenuItem>
            <GlassMenuItem @select="action = t('已移到归档', 'Moved to archive')">{{ t('归档', 'Archive') }}</GlassMenuItem>
            <GlassMenuItem @select="action = t('已选择新建文件夹', 'New folder selected')">{{ t('新建文件夹…', 'New folder…') }}</GlassMenuItem>
          </GlassMenuSubContent>
        </GlassMenuSub>
        <GlassMenuSeparator />
        <GlassMenuItem destructive @select="action = t('已选择删除', 'Delete selected')">
          <Trash2 aria-hidden="true" /> {{ t('删除', 'Delete') }}
        </GlassMenuItem>
      </GlassMenuContent>
    </GlassMenu>
    <p class="min-h-5 text-sm" role="status">{{ action }}</p>
  </div>
</template>
