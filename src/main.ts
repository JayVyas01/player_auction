import { mount } from 'svelte'
import '@fontsource/noto-sans/latin-400.css'
import '@fontsource/noto-sans/latin-700.css'
import '@fontsource/noto-sans-devanagari/devanagari-400.css'
import '@fontsource/noto-sans-devanagari/devanagari-700.css'
import '@fontsource/noto-sans-gujarati/gujarati-400.css'
import '@fontsource/noto-sans-gujarati/gujarati-700.css'
import './app.css'
import App from './App.svelte'

export default mount(App, { target: document.getElementById('app')! })
