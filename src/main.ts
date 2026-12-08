import { createApp } from 'vue'
import { configureI18n, initColorMode } from 'civic-ui'
import { de } from 'civic-ui/locales'
import App from './App.vue'
import './assets/main.css'

configureI18n(de)
initColorMode({ default: 'auto' })

createApp(App).mount('#app')
