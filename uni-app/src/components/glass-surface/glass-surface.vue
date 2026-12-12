<template>
  <view class="lg-surface" :config="config" :change:config="glass.sync">
    <view class="lg-mount" />
  </view>
</template>

<script>
export default {
  props: { config: { type: Object, required: true } },
  emits: ['result'],
  methods: {
    deliver(value) { this.$emit('result', value) },
  },
}
</script>

<script module="glass" lang="renderjs">
function loadRenderer() {
  if (!window.liquidGlassLoading) {
    window.liquidGlassLoading = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.src = './static/liquidglass/renderer.js'
      script.onload = () => resolve(window.LiquidGlassUni)
      script.onerror = () => {
        window.liquidGlassLoading = null
        reject(new Error('Cannot load ' + script.src))
      }
      document.head.appendChild(script)
    })
  }
  return window.liquidGlassLoading
}

export default {
  methods: {
    sync(config, oldConfig, owner, instance) {
      if (!config) return
      // App renderjs has a detached Vue root. Use the descriptor of the bound view.
      const root = instance.$el
      loadRenderer().then(renderer => {
        const host = root.querySelector('.lg-mount')
        if (!host || !host.isConnected) return
        renderer.update(host, config, value => owner.callMethod('deliver', value))
      })
    },
  },
}
</script>

<style>
.lg-surface, .lg-mount { width: 100%; height: 100%; }
</style>
