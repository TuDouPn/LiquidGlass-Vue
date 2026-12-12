<template>
  <view class="roam-page" :ready="true" :change:ready="roam.start">
    <view class="roam-host">正在打开漫游…</view>
  </view>
</template>

<script module="roam" lang="renderjs">
// Keep the whole interactive scene in one view-layer tree, including its popups.
function resource(tag, attrs) {
  return new Promise((resolve, reject) => {
    const el = Object.assign(document.createElement(tag), attrs)
    el.onload = resolve
    el.onerror = reject
    document.head.appendChild(el)
  })
}
export default {
  methods: {
    start(value, previous, owner, instance) {
      if (!value) return
      const root = instance.$el
      if (!window.roamReady) {
        window.roamReady = Promise.all([
          resource('link', { rel: 'stylesheet', href: './static/roam/app.css' }),
          resource('script', { src: './static/roam/app.js' }),
        ])
      }
      window.roamReady.then(() => {
        const host = root.querySelector('.roam-host')
        if (host && host.isConnected) window.GlassRoam.mount(host)
      }).catch(error => {
        root.querySelector('.roam-host').textContent = '加载失败，请重新打开漫游'
        console.error(error)
      })
    },
  },
}
</script>

<style>
.roam-page { padding-top: var(--status-bar-height, 0px); background: #f5f7f4; }
</style>
