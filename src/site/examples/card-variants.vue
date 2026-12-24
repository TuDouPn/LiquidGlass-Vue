<script setup lang="ts">
import { t } from '../locale'
import { GlassCard } from '../../components'
</script>

<template>
  <div class="finish-scene">
    <div class="finish-colors" aria-hidden="true">
      <span />
      <span />
    </div>
    <div class="finish-cards">
      <GlassCard surface="liquid" class="finish-card" :tint="0.34" :blur="2" live>
        <strong>{{ t('清透', 'Clear glass') }}</strong>
        <p>{{ t('色罩 0.34 · 模糊 2 px', 'Tint 0.34 · 2 px blur') }}</p>
      </GlassCard>
      <GlassCard surface="liquid" class="finish-card" :tint="0.76" :blur="12" live>
        <strong>{{ t('磨砂', 'Frosted glass') }}</strong>
        <p>{{ t('色罩 0.76 · 模糊 12 px', 'Tint 0.76 · 12 px blur') }}</p>
      </GlassCard>
    </div>
  </div>
</template>

<style scoped>
.finish-scene {
  position: relative;
  isolation: isolate;
  overflow: hidden;
  display: grid;
  place-items: center;
  min-height: 260px;
  padding: 28px 16px;
  background: #e9edf4;
}

.dark .finish-scene { background: #1c212b; }

.finish-colors {
  position: absolute;
  z-index: -1;
  inset: 0;
  display: grid;
  align-content: center;
  gap: 11px;
  pointer-events: none;
}

.dark .finish-colors { opacity: 0.48; }

.finish-colors span {
  height: 36px;
  margin-inline: -66px -30px;
  border-radius: 99px;
  background: repeating-linear-gradient(105deg, #a0c9ff 0 70px, #f3bb70 70px 145px, #9ecdb9 145px 210px, #bba7f5 210px 286px);
}

.finish-colors span + span {
  margin-inline: -22px -74px;
  background: repeating-linear-gradient(105deg, #f8a3a1 0 74px, #adbcfb 74px 156px, #8dd3d2 156px 224px, #f4cf82 224px 286px);
}

@media (prefers-reduced-motion: no-preference) {
  .finish-colors span { animation: color-drift 8s ease-in-out infinite alternate; }
  .finish-colors span + span { animation-direction: alternate-reverse; }
}

@keyframes color-drift { from { transform: translateX(-24px); } to { transform: translateX(26px); } }

.finish-cards { width: min(100%, 386px); display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
.finish-card { display: grid; align-content: center; gap: 8px; min-height: 120px; padding: clamp(12px, 3.2vw, 23px); }
.finish-card strong { font-size: 18px; }
.finish-card p { margin: 0; font-size: 13px; line-height: 1.45; }
</style>
