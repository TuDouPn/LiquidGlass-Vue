<script setup lang="ts">
import { useId } from 'vue'
const id = useId()
</script>

<template>
  <svg class="playground-sky" aria-hidden="true" viewBox="0 0 800 620" preserveAspectRatio="xMidYMid slice">
    <defs>
      <linearGradient :id="id+'sky'" x1=".25" y1="0" x2=".55" y2=".8">
        <stop stop-color="#4563d5" /><stop offset=".34" stop-color="#afabf0" />
        <stop offset=".59" stop-color="#ffb5a1" /><stop offset=".86" stop-color="#ffe797" />
      </linearGradient>
      <linearGradient :id="id+'sun'" x2=".15" y2="1">
        <stop stop-color="#fffee2" /><stop offset="1" stop-color="#ffba68" />
      </linearGradient>
      <linearGradient :id="id+'mountain'" x2=".6" y2=".45">
        <stop stop-color="#553a98" /><stop offset=".68" stop-color="#ee7296" /><stop offset="1" stop-color="#ffb580" />
      </linearGradient>
      <linearGradient :id="id+'sea'" x2=".2" y2="1">
        <stop stop-color="#7de3ee" /><stop offset=".34" stop-color="#4078cd" /><stop offset="1" stop-color="#202579" />
      </linearGradient>
      <linearGradient :id="id+'ridge'" x2=".9" y2=".32">
        <stop stop-color="#261452" /><stop offset=".7" stop-color="#6651d5" /><stop offset="1" stop-color="#cb89ea" />
      </linearGradient>
    </defs>
    <rect width="800" height="620" :fill="'url(#'+id+'sky)'" />
    <circle cx="550" cy="218" r="125" :fill="'url(#'+id+'sun)'" />
    <path d="M-10 192 Q94 151 255 254 T590 275 T840 258 V650 H-10Z" :fill="'url(#'+id+'mountain)'" />
    <path d="M-10 142 C210 130 144 338 486 355 S697 170 840 186 V650 H-10Z" :fill="'url(#'+id+'ridge)'" />
    <g fill="none" stroke="#ffdbf8" stroke-opacity=".52">
      <path v-for="i in 22" :key="i" :d="`M-10 ${142+i*9} C210 ${130+i*7} 144 ${338+i*3} 486 ${355+i*4} S697 ${170+i*10} 840 ${186+i*11}`" />
    </g>
    <path d="M-10 412 C330 492 541 199 840 252 V650 H-10Z" :fill="'url(#'+id+'sea)'" />
    <g fill="none" stroke="#bcfbff" stroke-opacity=".68">
      <path v-for="i in 25" :key="i" :d="`M-10 ${412+i*4} C330 ${492+i*8} 541 ${199+i*4} 840 ${252+i*8}`" />
    </g>
    <path d="M-10 358 C310 352 402 652 840 422 V650 H-10Z" :fill="'url(#'+id+'ridge)'" />
    <g fill="none" stroke="#bab4ff" stroke-opacity=".52">
      <path v-for="i in 32" :key="i" :d="`M-10 ${356+i*9} C310 ${352+i*5} 402 ${652+i*3} 840 ${422+i*11}`" />
    </g>
  </svg>
</template>
