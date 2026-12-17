import {expect, test} from 'vitest'
import { createSSRApp } from 'vue'
import { renderToString } from 'vue/server-renderer'
import App from '../src/App.vue'
test('entry renders', async()=>expect((await renderToString(createSSRApp(App))).trim().length).toBeGreaterThan(0))
