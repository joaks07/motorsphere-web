import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fuentes auto-hosteadas (OFL) — sin dependencia de Google Fonts CDN.
//
// Inter y JetBrains Mono van en VERSIÓN VARIABLE: un único fichero cubre de
// 100 a 900 en vez de uno por peso. Medido sobre el subconjunto latino, que es
// el único que descargan los seis idiomas de la app:
//   · Inter     94,5 kB (400+500+600+700) → 47,1 kB
//   · JetBrains 42,7 kB (500+700)         → 39,5 kB
// Unos 50 kB menos en la primera carga, un tercio del peso tipográfico.
//
// Y arregla algo que estaba roto sin que se notara: el código pide pesos 800 y
// 900 en varios sitios y NO se cargaban, así que el navegador los falsificaba
// engordando el 700. El eje variable los cubre de verdad.
//
// Archivo Narrow se queda estática a propósito: es la de titulares, se usa con
// cuentagotas y en la práctica solo se descarga su 700 itálica (12,6 kB). Su
// versión variable pesa 18,3 kB, así que cambiarla sería empeorar.
import '@fontsource-variable/inter/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import '@fontsource/archivo-narrow/500.css'
import '@fontsource/archivo-narrow/600.css'
import '@fontsource/archivo-narrow/700.css'
import '@fontsource/archivo-narrow/700-italic.css'
import './design/global.css'
import { applyTheme } from './design/theme.js'
import AppShell from './app/shell.jsx'

// Aplica el tema antes del primer render (evita flash de tema)
try { applyTheme(localStorage.getItem('ms_theme') === 'light' ? 'light' : 'dark') }
catch (e) { applyTheme('dark') }

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AppShell />
  </StrictMode>,
)
