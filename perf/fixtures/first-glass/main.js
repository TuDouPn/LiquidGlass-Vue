import { createApp } from 'vue'
import Sample from './Sample.vue'
import './style.css'

const url = new URL(location.href)
const surface = url.searchParams.get('surface') || 'hybrid'
document.documentElement.classList.toggle('dark', matchMedia('(prefers-color-scheme: dark)').matches)
window.actions = []
createApp(Sample, { kind: url.pathname.split('/').pop(), surface }).mount('main')
