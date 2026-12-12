<script setup>
defineProps({ place: Object })
</script>
<template>
  <div class="scene" :style="{background:'linear-gradient('+place.sky+')'}">
    <svg viewBox="0 0 480 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <circle cx="342" cy="92" r="68" fill="#fffade" opacity=".22"/>
      <circle cx="342" cy="92" r="46" fill="#fffade"/>
      <path :fill="place.far" d="M0 136 43 111 67 118 103 87 117 97 140 69 198 133 224 123 275 165 322 133 353 152 427 83 454 113 480 95V300H0Z"/>
      <path fill="#fff" opacity=".66" d="M82 105 103 87 117 97 140 69 178 111 147 91 150 101 133 88 115 105 103 96Z"/>
      <path :fill="place.mid" d="M0 102Q70 111 121 155L166 167 198 164 286 192 407 142 480 116V300H0Z"/>
      <path :fill="place.water" d="M0 184H480V300H0Z"/>
      <path stroke="#fff8dc" stroke-width="3" opacity=".72" d="M289 191h85m-103 8h80m-63 9h106m-89 10h38m-82 11h94m-67 12h85m-140 12h94m-58 18h68"/>
      <path :fill="place.near" d="M0 142 43 160 75 166 118 190 166 200 239 208 102 214 46 228 0 239ZM480 156 438 172 414 201 367 221 396 230 480 234ZM0 217Q131 265 201 265L338 300H0ZM480 232 393 252 315 300H480Z"/>
      <g :fill="place.near">
        <path v-for="i in 18" :key="i" :transform="'translate('+(i<11 ? (i-1)*13 : 490-(i-11)*12)+' '+(i<11?155+i*5:160+(i-10)*9)+') scale('+(0.6+(i*13%7)/6)+')'" d="M0 0h-12l7-15h-5l7-14h-4L0-50l7 21H3l7 14H5L12 0Z"/>
      </g>
      <path d="M0 277 Q145 247 287 293L480 263V300H0Z" fill="#072d34" opacity=".7"/>
      <g transform="translate(272 211)"><path fill="#fff9df" d="M0 0v-36L-19 0Zm3 0v-24L14 0Z"/><path fill="#143339" d="M-23 3h42l-8 6h-26Z"/></g>
      <path d="M230 56q6-3 11 3 2-7 10-8m-36 17q6-3 10 3 3-6 8-7" fill="none" stroke="#25474b" stroke-width="2"/>
    </svg>
    <div class="place"><small>{{ place.en }}</small><strong>{{ place.label }}</strong></div>
  </div>
</template>
<style scoped>
.scene { position:relative; height:clamp(215px,58vw,315px); overflow:hidden }
.scene svg { width:100%;height:100%;position:absolute;inset:0 }
.place { position:absolute;left:7%;top:10%;color:#123237;display:grid;gap:4px }
.place small { font-size:10px;font-weight:700;letter-spacing:3px }
.place strong { font-size:34px;letter-spacing:3px }
</style>
