<template>
  <view class="stage">
    <view class="shell">
      <view class="mast"><text>LiquidGlass</text><text class="tag">UNI-APP</text></view>
      <view class="scene">
        <view class="orb sun" />
        <view class="orb sea" />
        <view class="orb pool" />
        <glass-card :live="playing" :tint="0.32">
          <view class="eyebrow">SOUND STUDY &nbsp; / &nbsp; 01</view>
          <view class="title">潮汐</view>
          <view class="wave">
            <view v-for="(height, index) in bars" :key="index" class="bar"
              :class="{ moving: playing }"
              :style="{ height: height * volume / 100 + 4 + 'px', animationDelay: -index * 0.14 + 's' }" />
          </view>
          <view class="actions">
            <glass-button :label="playing ? '暂停动效' : '开始动效'" @click="playing = !playing" />
            <text class="counter">{{ volume }}%</text>
          </view>
        </glass-card>
      </view>
      <view class="panel">
        <view class="row">
          <text class="heading">波形动效</text>
          <glass-switch v-model="playing" label="启用" />
        </view>
        <view class="rule" />
        <glass-slider v-model="volume" label="振幅" :min="0" :max="100" :step="1" />
      </view>
      <view class="hint">拖动滑块调整振幅，点按玻璃按钮切换动效。</view>
    </view>
  </view>
</template>

<script setup>
import { ref } from 'vue'
const playing = ref(false)
const volume = ref(68)
const bars = Array.from({ length: 43 }, (_, i) =>
  Math.round(10 + 68 * Math.abs(Math.sin(i * 0.23) * Math.cos(i * 0.51))))
</script>

<style scoped>
.stage { overflow: hidden; min-height: 100vh; padding: 0 24px; background: linear-gradient(160deg, #fafbff, #e4ecfa); }
.shell { max-width: 430px; margin: 0 auto; padding: calc(26px + var(--status-bar-height, 0px)) 0 48px; }
.mast, .actions, .row { display: flex; align-items: center; justify-content: space-between; }
.mast { font-size: 22px; font-weight: 700; letter-spacing: -1px; }
.tag, .eyebrow { font-size: 11px; font-weight: 600; letter-spacing: 2px; }
.tag { border: 1px solid #bfcbdf; border-radius: 24px; padding: 6px 10px; }
.scene { position: relative; padding: 60px 0; }
.orb { position: absolute; border-radius: 50%; }
.sun { width: 63%; height: 64%; top: 6%; right: -7%; background: linear-gradient(140deg, #ffe18c, #ff756a 65%, #d579da); }
.sea { width: 82%; height: 68%; left: -16%; bottom: 6%; background: linear-gradient(140deg, #85f8fb, #58aeff 50%, #7255ea); }
.pool { width: 60%; height: 40%; right: -4%; bottom: 9%; background: linear-gradient(120deg, #7a88ff, #a6f0e9); }
.title { font-weight: 700; font-size: 40px; margin-top: 6px; letter-spacing: 3px; }
.wave { height: 96px; display: flex; align-items: center; justify-content: space-between; margin: 6px 0 18px; }
.bar { width: 1.2%; border-radius: 4px; background: #182f5a; }
.moving { animation: breathe 1.15s ease-in-out infinite alternate; }
@keyframes breathe { from { transform: scaleY(.45) } to { transform: scaleY(1.15) } }
.counter { font-size: 18px; font-variant-numeric: tabular-nums; }
.panel { background: #fff; border-radius: 24px; padding: 22px 24px 14px; }
.heading { font-weight: 600; font-size: 16px; }
.rule { height: 1px; background: #e9edf4; margin: 20px 0; }
.hint { font-size: 12px; color: #526784; line-height: 1.7; margin: 16px 8px; text-align: center; }
</style>
