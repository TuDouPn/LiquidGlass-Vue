<template>
  <div class="site-light" aria-hidden="true" />
</template>

<style scoped>
.site-light {
  position: fixed;
  inset: var(--header-height) 0 0;
  pointer-events: none;
  overflow: hidden;
  z-index: -1;
  background:
    radial-gradient(ellipse 70% 95% at 80% 0%, #ccd9f161, transparent 76%),
    radial-gradient(ellipse 65% 88% at 8% 80%, #c6e2ef69, transparent 74%);
}

/* A single broad reflection, with the brightest part kept outside the text column. */
.site-light::before {
  content: '';
  position: absolute;
  inset: -22% -14%;
  background: radial-gradient(ellipse 62% 53% at 50% 50%,
    transparent 55%, #bccde21a 72%, #a6bdd53b 83%,
    #bfc8eb52 88%, #ffe8da55 90%, #fffffff2 92%,
    #e5f7ff94 93%, #94bcda42 95%, transparent 100%);
  mask-image: linear-gradient(90deg, black 10%, transparent 42% 59%, black 88%);
  transform: rotate(-24deg);
}
.dark .site-light {
  background:
    radial-gradient(ellipse 70% 80% at 88% 0%, #27304a75, transparent 76%),
    radial-gradient(ellipse 60% 80% at 0% 76%, #18344865, transparent 78%);
}
.dark .site-light::before { opacity: .16; }
@media (prefers-reduced-motion: no-preference) {
  .site-light:not(.site-light-still)::before { animation: refocus 5s ease-in-out infinite alternate; }
  @keyframes refocus {
    from { transform: rotate(-24deg) scale(.96); }
    to { transform: rotate(-17deg) scale(1.05); }
  }
}
@media (max-width: 760px) {
  .site-light::before {
    inset: -6% -22%;
    mask-image: linear-gradient(transparent, black 10%, transparent 36% 62%, black 92%, transparent),
      linear-gradient(90deg, transparent, black 14% 86%, transparent);
    mask-composite: intersect;
  }
}
</style>
