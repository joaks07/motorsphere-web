# Cambio de temporada

Qué pasa solo y qué hay que hacer a mano cada año. Escrito para el paso de
2026 a 2027; vale igual para los siguientes cambiando los años.

## Lo que pasa solo

| Qué | Cómo |
|---|---|
| **Calendario de la temporada que viene** | `scripts/actualizar-calendario.mjs` lee los artículos de temporada de Wikipedia y escribe `src/data/calendario.auto.js`. El proceso de los lunes lo regenera y lo mete en su PR, porque los calendarios provisionales cambian durante el invierno. Se sabe el día, no la hora: la app pone «hora por confirmar». |
| **Parrillas de la temporada que viene** | `scripts/actualizar-parrillas.mjs` lee la lista de inscritos de cada artículo de 2027 y escribe `src/data/parrillas.auto.js`. Lo regenera el proceso de los lunes; la serie sin lista aún se queda fuera (o conserva la que tenía). Con ellas: la tabla de 2027 en Clasificación (todos a cero), las fichas de quien debuta (`debut: 2027`) y el Fantasy. |
| **Fantasy global, por categorías y ligas con mercado** | Juegan los fines de semana que haya en el calendario. Los de 2027 se juegan con la parrilla de 2027 de cada serie si ya está publicada (`plantillaDeTemporada` en `src/data/parrillas.js`): el precio sale de lo que cada uno hizo en 2026 **en esa misma categoría**; quien llega nuevo a ella sale al mínimo. Sin parrilla, con la tabla de 2026. |
| **Fantasy de F1 de temporada** | Juega la temporada de la próxima carrera de F1 que no ha cerrado (`temporadaF1`). Al cerrar la última de 2026 pasa a 2027 con la parrilla de 2027 (entra el novato, sale quien deja la F1) y precios de pretemporada sacados de cómo rindió cada uno en 2026. |
| **Pilotos retirados** | `scripts/actualizar-retirados.mjs` mira la entradilla del artículo de Wikipedia de cada piloto de nuestras tablas y del Histórico que no está en ninguna parrilla de la temporada que viene. Solo marca «Retirado» si lo dice («former racing driver») y nada lo contradice («currently competes…»). Lo regenera el proceso de los lunes. |
| **Trayectorias de las fichas** | No se escribe ninguna a mano: las que había tenían temporadas que el piloto no corrió y títulos que no ganó. De 2020 en adelante salen del Histórico (`trayectorias.auto.js`) y quien solo está en él tiene ficha (`fichasHistoricas.auto.js`); los dos los escribe `generar-trayectorias.mjs`, que lanzan solos `archivar-temporada.mjs` y `cerrar-temporada.mjs`. Lo anterior y las series que no archivamos salen de las tablas del artículo de cada piloto (`trayectoriasPrevias.auto.js`, ver «Al cerrar»). La ficha las junta en `data/carreraVerificada.js`. |
| **Cabecera de las fichas** | Puesto, victorias, podios y puntos salen de la clasificación con su año (`cifrasDeCabecera`). Los títulos se cuentan por serie desde el palmarés y la lista anterior a 2015 (`data/titulos.js`). Los campos `wins`, `podiums`, `poles`, `races` y `champ` de `driverProfiles.js` ya no se enseñan. |
| **Palmarés** | El escrito a mano (`PALMARES_MANUAL` en `standings.js`) tenía campeones equivocados. Donde el Histórico tiene la tabla final, manda su campeón (`palmares.auto.js`, que escribe `archivar-temporada.mjs`); las discrepancias salen en su informe para revisarlas. |
| **Clasificación: 2020 … 2027** | El selector de años de Clasificación enseña las seis temporadas anteriores (archivo; la que falte en una serie lo dice), la que está en curso y la siguiente (parrilla a cero). Los años salen de `TEMPORADA` y de `ANIO_PARRILLAS`. |
| **Clasificación de las ligas** | Cuenta solo la temporada que se juega. Si una liga tiene jornadas de varias, se elige cuál ver. |
| **Catálogo de Supabase** | `scripts/cargar-catalogo-supabase.mjs` carga los fines de semana y las temporadas de todos los años del calendario. Lo ejecuta el proceso de los lunes. |

## Lo que hay que hacer a mano

### En diciembre, cuando acabe la última serie

1. Comprobar que el proponedor de los lunes ha cargado la última ronda de cada serie: «Clasificación», sin carreras pendientes.
2. Guardar las clasificaciones finales en el Histórico:
   ```bash
   node scripts/cerrar-temporada.mjs --anio 2026
   node scripts/cerrar-temporada.mjs --anio 2026 --escribir
   ```
   Sin `--todas`, solo guarda las series que han llegado a su última ronda. El primer comando solo cuenta; el segundo escribe `src/data/seasonArchive.auto.js`.

   Para un año que ya no está en la tabla de la app (2025 se cargó así), el archivo se lee de Wikipedia y se comprueba el campeón contra el palmarés:
   ```bash
   node scripts/archivar-temporada.mjs --anio 2025 --avisos
   node scripts/archivar-temporada.mjs --anio 2025 --escribir
   ```

### Al cerrar: pasar la app a la temporada nueva

Hecho así en diciembre de 2026 (de 2026 a 2027). Se puede cambiar `TEMPORADA` en cuanto la temporada está cerrada, sin esperar a la primera carrera:

- Cada tabla dice de qué año son sus datos (`temporada`; las escritas a mano son de `TEMPORADA_DATOS_MANUALES`, en `src/data/temporadaDeDatos.js`). Mientras sea anterior a `TEMPORADA`, en Clasificación el año nuevo es su parrilla a cero, y el año cerrado conserva su vista completa (pestañas, evolución, resultados y campeón).
- Fichas de piloto (`perfilAlDia`) y de equipo (`equiposAlDia.js`): con la temporada de su tabla cerrada, enseñan el resultado final y suman el título; con la parrilla nueva publicada, el equipo y los pilotos nuevos.
- El Fantasy compara el año del fin de semana con el de los datos de la tabla, no con `TEMPORADA`.
- Las series que no se leen solas (NASCAR, Xfinity, Trucks) se cierran con la tabla final de `archivar-temporada.mjs`, copiada a `standings.auto.js` con `temporada` y `cerrada`.
- Al cerrar el año, o al añadir una biografía, releer los artículos de los pilotos. Al final dice a quién no ha podido comprobar:
  ```bash
  node scripts/actualizar-trayectorias-previas.mjs --escribir
  ```

### Cuando empiece la temporada (enero-marzo, con la primera carrera)

3. Si no se hizo al cerrar, cambiar el año en **`src/config/temporada.js`**: `TEMPORADA = 2027`. Regenerar las parrillas para 2028 cuando haya artículos (`node scripts/actualizar-parrillas.mjs --escribir`; sin `--anio` toma `TEMPORADA + 1`). Hasta entonces, el selector de Clasificación enseña 2026 · 2027 y la tabla de 2028 dice «aún sin publicar». Con el cambio de año:
   - el proponedor lee los artículos de 2027 (`standings-fuentes.js` pasa cada página al año);
   - trata cada serie como **temporada nueva**: que los puntos bajen o que la fuente vaya «por detrás» de lo que teníamos es lo esperado y no bloquea la propuesta. Las entradas nuevas de `standings.auto.js` llevan `temporada: 2027`.
4. Revisar el primer PR del proponedor con más cuidado que de costumbre: es el que cambia las parrillas.
5. Las series que no se leen de Wikipedia (`NO_AUTOMATIZABLES` en `standings-fuentes.js`) y la parte manual de `standings.js` siguen con los datos de 2026: hay que ponerlas a mano.
6. Resultados carrera a carrera de F1 de 2027 para el Fantasy de temporada: añadir el año en `RESULTADOS_F1` (`src/data/fantasy.js`) en cuanto haya resultados.
7. Ejecutar otra vez el calendario de ese año para las series que salieron tarde:
   ```bash
   node scripts/actualizar-calendario.mjs --anio 2027 --escribir
   ```

## Qué no está resuelto todavía

- Los novatos de F1 llevan un código generado (`f1~nombre`). Cuando lleguen los resultados de 2027 a `RESULTADOS_F1`, el código de cada piloto tiene que casar con el de los resultados, o no puntuará.
- Las parrillas de resistencia vienen por clase (subsección «Hypercar», «LMP2»…). IMSA y GTWS solo leen la primera tabla de inscritos, que en invierno suele estar a medias.

- El modo de temporada nueva del proponedor está probado con datos de ejemplo, no con los de 2027. Las tablas de 2027 de Wikipedia estaban vacías cuando se escribió. El primer lunes con datos reales hay que mirar el informe.
- Los resultados oficiales del Fantasy de fin de semana (`resultadosOficiales`) casan la ronda por el nombre del Gran Premio. El calendario generado usa el nombre inglés de Wikipedia («Australian Grand Prix»); cuando lleguen los resultados de 2027 habrá que comprobar que casan.
