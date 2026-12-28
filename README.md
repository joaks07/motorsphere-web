# Motorsphere

Calendario, clasificaciones, fichas y juegos de más de 30 campeonatos de motor, en seis idiomas: <https://motorsphere.vercel.app>

Proyecto independiente. No está asociado con la FIA, Formula One, Dorna Sports, NASCAR ni ninguna otra organización.

## Arrancar

```bash
npm ci
npm run dev      # http://localhost:5173
npm test
npm run build
```

Las cuentas, las noticias y los pagos son opcionales: sin sus variables de entorno, esas partes quedan apagadas. `.env.example` las lista; `SUPABASE.md` y `STRIPE.md` explican cómo configurarlas.

## Qué hay en cada carpeta

| Carpeta | Contenido |
|---|---|
| `src/app` | Pantallas y componentes (React y Vite) |
| `src/data` | Calendarios, clasificaciones, fichas y reglas de los juegos. Los `*.auto.js` los generan los scripts |
| `scripts` | Actualización y comprobación de los datos, y páginas estáticas |
| `api` | Funciones de servidor: noticias y pagos |
| `supabase` | Migraciones de la base de datos |

`TEMPORADA.md` explica cómo se cierra una temporada y se abre la siguiente. Los comentarios que citan `LANZAMIENTO.md` o `MONETIZACION.md` se refieren a notas internas que no se publican.

## Colaborar

La guía está en [CONTRIBUTING.md](CONTRIBUTING.md) (en inglés). Puedes escribir en español o en inglés.

## Licencia

El **código** tiene licencia [GNU AGPL 3.0 o posterior](LICENSE): se puede usar, modificar y redistribuir, y quien ofrezca una versión modificada, también como servicio web, tiene que publicar su código con la misma licencia.

Copyright © 2026 Motorsphere

Lo que procede de terceros conserva su propia licencia:

- **Datos deportivos:** en su mayor parte, de los artículos de Wikipedia, [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
- **Trazados de circuitos:** de Wikimedia Commons o dibujados con datos de © colaboradores de OpenStreetMap, [ODbL](https://www.openstreetmap.org/copyright).
- **Fotos:** cada una con la autoría y la licencia que muestra la app.
- **Nombres y marcas** de campeonatos, equipos y circuitos: de sus propietarios.
