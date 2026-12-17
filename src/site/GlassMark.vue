<script setup lang="ts">
import { useId } from 'vue'
const id = useId()
</script>

<template>
  <svg aria-hidden="true" viewBox="0 0 240 220">
    <defs>
      <linearGradient :id="`${id}-gel`" x2="1" y2=".4">
        <stop stop-color="#0ad2ef"/><stop offset=".54" stop-color="#568ff2"/><stop offset="1" stop-color="#9867eb"/>
      </linearGradient>
      <linearGradient :id="`${id}-rim`" x2=".25" y2="1">
        <stop stop-color="#fff"/><stop offset=".5" stop-color="#75ecff"/><stop offset=".83" stop-color="#987aff"/><stop offset="1" stop-color="#ffcc74"/>
      </linearGradient>
      <radialGradient :id="`${id}-shine`" cx=".46" cy=".45" r=".56">
        <stop stop-color="white" stop-opacity=".26"/><stop offset=".72" stop-color="#232788" stop-opacity=".14"/><stop offset="1" stop-color="white" stop-opacity=".72"/>
      </radialGradient>
      <path :id="`${id}-drop`" d="M19 116C26 69 52 60 88 61C128 63 151 13 191 28C233 44 230 116 203 150C172 188 136 159 98 183C49 213 6 180 19 116Z"/>
    </defs>
    <use :href="`#${id}-drop`" :fill="`url(#${id}-gel)`"/>
    <use :href="`#${id}-drop`" :fill="`url(#${id}-shine)`" :stroke="`url(#${id}-rim)`" stroke-width="6"/>
    <path d="M33 107Q42 73 85 73C135 76 155 23 190 40" stroke="white" stroke-width="4" opacity=".78" fill="none" stroke-linecap="round"/>
  </svg>
</template>
