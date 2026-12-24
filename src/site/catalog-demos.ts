import { defineAsyncComponent, type Component } from 'vue'

function lazyDemo(load: () => Promise<{ default: Component }>) {
  let loaded: Component | undefined
  let pending: Promise<Component> | undefined

  function preload() {
    return pending ??= load().then(({ default: demo }) => {
      loaded = demo
      return demo
    }, error => {
      pending = undefined
      throw error
    })
  }

  const lazy = defineAsyncComponent(preload)
  return { preload, get component() { return loaded ?? lazy } }
}

export const catalogDemos = {
  tabBar: lazyDemo(() => import('./examples/tab-bar-variants.vue')),
  carousel: lazyDemo(() => import('./examples/carousel.vue')),
  card: lazyDemo(() => import('./examples/card.vue')),
  swipeList: lazyDemo(() => import('./examples/swipe-list.vue')),
}
