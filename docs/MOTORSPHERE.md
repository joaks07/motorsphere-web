---
title: MOTORSPHERE
type: proyecto
tags: [motorsport, app, react, vite, diseño/stitch, frontend]
estado: en-rediseño
plataforma: web (React + Vite)
actualizado: 2026-06-27
---

# 🏎️ MOTORSPHERE

> Hub web de **motorsport multi-serie** que cubre **21+ categorías** mundiales
> (F1, MotoGP, IndyCar, NASCAR, WorldSBK, Formula E, Moto2/Moto3, F2, F3,
> F1 Academy, Porsche Supercup, Red Bull Rookies Cup, FREC, F4, WEC, GTWS…).
> Proyecto personal con ambición comercial (App Store / Google Play / web app).

## 🏁 Qué es

Una sola app que reúne **cronometraje en vivo, calendario, clasificaciones,
perfiles de pilotos/equipos/circuitos, guía de TV, noticias y herramientas**.
La temporada 2026 se trata como un universo de datos coherente (en parte real
hasta 2024-25, en parte simulado para 2026).

## 📊 Contenido (el "cerebro")

| Dato | Cantidad |
|---|---|
| Entradas de búsqueda (pilotos + equipos + circuitos) | **248** |
| Perfiles de piloto (trayectoria completa) | **221** |
| Perfiles de equipo | **10** |
| Fechas de calendario 2026 | **60** |
| Series con clasificación | **21** |
| Países en guía de TV | **24** |

> Premisa de la app: en su línea temporal 2026, **Bezzecchi** es campeón MotoGP
> 2025 y **Bulega** firma una temporada perfecta 18/18 en WorldSBK.

## 🧭 Navegación (rediseño · 7 destinos)

Antes: ~22 vistas dispersas → ahora **7 destinos + command bar ⌘K**.

| Destino | Contenido | Estado |
|---|---|---|
| **Live** | Command Center: cabecera de sesión, leaderboard, telemetría, pista | ✅ |
| **Standings** | Pilotos · Equipos · Evolución (gráfico) · Campeones | ✅ |
| **Explore** | Pilotos (+ficha) · Equipos · Circuitos | ✅ |
| **Calendar** | Próximas (cuenta atrás) · Temporada (agenda) | ✅ |
| **TV** | Guía por país (24) con directo/pago | ✅ |
| **Feed** | Noticias + IA | ⬜ pendiente |
| **Lab** | Calc pit-stop · duelo · predicciones · comparador | ⬜ pendiente |

Globales: **⌘K** (buscar/saltar, estilo Raycast) · **campana** "Mis categorías"
(favoritos persistentes) · **toggle de tema** dark/light.

## 🎨 Sistema de diseño — "Technical Precision & Trackside Grit" (Stitch)

- **Paleta:** gris-técnico (`#121416`) · **oro de podio** `#f2ca50` (P1/premium) ·
  **morado sector** `#a855f7` (vuelta rápida) · **rojo slick** `#ef4444` (live/alertas).
- **Tipografía:** Archivo Narrow (títulos/números, itálica) · Inter (cuerpo) ·
  JetBrains Mono (datos/tiempos).
- **Formas:** 0px radius (todo angular), bordes hairline en vez de sombras,
  **grid de telemetría** de fondo, **crosshairs** en paneles, **timing tower** lateral.

## 🏗️ Arquitectura

- **App antigua:** un único `src/App.jsx` (~11.800 líneas) → servida en `/`.
- **Rediseño (en curso):** modular y servido en `/new.html`. Conserva el "cerebro"
  (datos + lógica), reemplaza el "cuerpo" (UI).

```
src/
  design/   tokens.js · theme.js · global.css
  data/     searchData · driverProfiles · teamProfiles · standings
            calendar · tv · timing
  lib/      timing.js (generador de cronometraje)
  app/      icons.jsx · shell.jsx
            screens/  Live · Standings · Explore · Calendar · TV
  main-new.jsx
new.html    (entrada en paralelo)
```

## ⚙️ Stack técnico

- React 19 · Vite 8 · D3 (mapa mundial) · recharts.
- Tema vía variables CSS, sin dependencia de UI kit.
- Datos OpenF1 para F1 en vivo (limitación: licencia de uso no comercial).

## ▶️ Cómo arrancar

```powershell
cd motorsphere
npm run dev
# App antigua:  http://localhost:5173/
# Rediseño:     http://localhost:5173/new.html
```

## 📌 Pendientes

- [ ] Pantallas **Feed** y **Lab** del rediseño.
- [ ] Migrar mapa mundial D3 al nuevo Explore.
- [ ] Swap de `main.jsx` cuando el rediseño esté completo.
- [ ] Sustituir OpenF1 por feed con licencia (hito clave para adquisición).
- [ ] Lanzamiento App Store / Google Play.

## 🔗 Relacionado

[[Stitch design system]] · [[OpenF1]] · [[Rediseño UI 2026]]
