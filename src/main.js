import { createApp } from 'vue'
import { createPinia } from 'pinia'
import router from './router'
import './assets/css/tokens.css'
import App from './App.vue'
import { installDialogFocus } from './utils/dialogFocus'

const app = createApp(App)
app.use(createPinia())
app.use(router)
app.mount('#app')
const stopDialogFocus = installDialogFocus()
if (import.meta.hot) import.meta.hot.dispose(stopDialogFocus)
