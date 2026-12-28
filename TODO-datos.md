# Pendientes de datos — Motorsphere

Estado tras aplicar los PDFs de clasificaciones de referencia (11 de agosto de 2026),
incluida la hoja de correcciones del PDF MASTER.

> [!note] Revisado el 13-ago-2026: se decidió dejar todo este documento tal cual.
> 294 banderas y 373 equipos sin verificar (§1-2), las 6 categorías sin
> clasificación completa (§3), los números de coche (§3b) y las sedes de F4
> USA/Brasil (§4b) se mantienen como están — no bloquean el lanzamiento y no hay
> fuente fiable para completarlos sin inventar datos. Si en el futuro aparece una
> fuente real (PDF, CSV, calendario oficial), se aplica igual que los PDFs
> anteriores.
>
> **Actualización 13-ago-2026:** `App.jsx` legacy y sus 3 dependencias
> exclusivas (§4c) se eliminaron en la limpieza de espacio de esta fecha —
> ver git log si hace falta consultar la implementación de referencia.

## 1. Banderas de nacionalidad sin verificar

> [!warning] El PDF MASTER incluía una columna «Bandera» pero **no es recuperable**.
> Los emoji se escribieron con la fuente **ZapfDingbats**, que no contiene glifos de
> banderas: al extraer el texto salen como `nn` / `■■`, no como país. Verificado con
> pypdf y con pdfplumber (`fontname: ZapfDingbats`). Para aprovechar esa columna haría
> falta el documento en un formato que conserve el texto (HTML, CSV, Markdown o el
> original antes de exportar a PDF).

Los pilotos que no existían antes en la app se han añadido con bandera neutra `🏳️`
en vez de inventar una nacionalidad.

Para localizarlos:

```bash
node --input-type=module -e "
const m = await import('./src/data/standings.js');
const s = await import('./src/data/subChampionships.js');
const all = { ...m.STANDINGS_DATA, ...s.SUB_STANDINGS_DATA };
for (const [k,d] of Object.entries(all)) {
  const sin = (d.drivers||[]).filter(x => x.flag === '\u{1F3F3}️');
  if (sin.length) console.log(k, '->', sin.map(x=>x.name).join(', '));
}"
```

Al corregir una bandera hay que tocar **dos sitios**: `src/data/standings.js`
(o `subChampionships.js`) y `src/data/searchData.js`.

## 2. Equipos sin verificar

Mismo motivo: los pilotos nuevos llevan `team:"—"`. La UI lo muestra tal cual sin
romperse. Se rellenan igual que las banderas.

## 3. Categorías que la fuente no pudo verificar

Estas conservan los datos anteriores porque el PDF declaró explícitamente que no
pudo recuperar una clasificación completa. **No se han inventado sustitutos.**

| Categoría | Motivo |
|---|---|
| F4 Alemania | El campeonato se estaba restableciendo en 2026; sin tabla oficial |
| ELMS — LMP2 | Sin clasificación completa expuesta. El MASTER cita un dato suelto: coche #22 Hanley/Saucy/Peebles con 58 pts |
| ELMS — LMP3 | Sin clasificación completa expuesta |
| ELMS — GT3/LMGT3 | Sin clasificación completa expuesta |
| IMSA — subclases (GTP, LMP2, GTD Pro, GTD) | Solo se obtuvo la tabla general, ya aplicada |
| GTWS — Sprint y Endurance | Solo se obtuvo la tabla general, ya aplicada |

## 3b. Números de coche (disponibles, sin aplicar)

El PDF MASTER expone el número de coche de F1, FREC, WEC, Supercars, F1 Academy y
MotoGP. **No se han incorporado** porque el modelo de datos de pilotos no tiene campo
`no` y la columna de F1 llega con un error interno (Antonelli y Hamilton figuran
ambos con el 44). Si interesa añadirlos, conviene contrastar antes con la fuente
oficial de cada serie.

## 4. Puntos marcados como no publicados

Cuando la fuente expuso el orden pero no la puntuación, el piloto lleva
`pts: null` y la tabla muestra `—` con un tooltip explicativo. Afecta sobre todo a
MotoGP (posiciones 6-26), WEC LMP2, F4 España, Porsche Carrera Cup Francia e
Italia, y a los pilotos conservados en las categorías fusionadas.

## 4b. Circuitos de series feeder — resuelto

F4 y Porsche Cup son ya categorías propias del mapa (33 circuitos cada una) con sus
sedes tomadas de los calendarios documentados en `subChampionships.js`.

Dos campeonatos quedan **sin sedes en el mapa** porque su nota no las nombra y no se
han inventado: **F4 USA** («8 rondas en EE.UU. y Canadá como apoyo al IMSA/IndyCar»)
y **F4 Brasil** («circuitos brasileños e internacionales de Sudamérica»). En cuanto
tengas sus calendarios se etiquetan en un minuto.

La Porsche Cup australiana tampoco hereda las 14 sedes de Supercars: disputa 7 rondas
de las 12 del anfitrión, así que darlas todas por buenas sería afirmar de más. La
alemana sí hereda las del DTM porque ambos calendarios tienen 8 rondas.

## 4c. Dependencias solo del código legacy — resuelto

`d3`, `topojson-client` y `recharts` solo los usaba `src/App.jsx`, la app antigua
de un solo archivo. El 13-ago-2026 se borró (junto con `legacy.html`, `new.html`,
`main.jsx`, `index.css`, `App.css` y las tres dependencias) por decisión explícita:
ya no entraba en el build de producción y no hacía falta como referencia.

## 4d. Legal y monetización

Los borradores de privacidad, términos y cookies están dentro de la app
(panel de cuenta → **Legal**) y describen lo que hace realmente. Antes de
publicar hay que revisarlos con un
profesional. El resto de decisiones comerciales están en `LANZAMIENTO.md`.

## 5. Metadatos de ronda inferidos

Donde el PDF no indicaba la ronda, `done`/`rounds` se dedujeron de los puntos del
líder y del calendario real de la serie, verificando que ningún total supere el
máximo teórico disponible. Conviene contrastarlos si aparece una fuente mejor.
