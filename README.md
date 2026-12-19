# Peón a Peón

Entrenador de ajedrez gratuito que funciona en el navegador del móvil:

- **Descarga tus partidas** de chess.com (API pública, sin contraseña).
- **Las analiza con Stockfish** en tu propio dispositivo: precisión, imprecisiones, errores y errores graves, con una explicación sencilla de cada fallo (pieza colgada, mate permitido, material que no cobraste…).
- **Lecciones** para jugadores que empiezan, con ejercicios verificados con Stockfish.
- **Misiones** que se cumplen solas cuando tus partidas analizadas muestran que aplicas lo aprendido.
- **Practica tus errores**: las posiciones donde fallaste se convierten en ejercicios.

Se puede instalar en el teléfono como una app (menú del navegador → «Añadir a pantalla de inicio»). Los datos se guardan solo en ese dispositivo; hay exportación e importación en Ajustes.

## Publicar en GitHub Pages

Settings → Pages → Build and deployment → Source: *Deploy from a branch* → Branch: `main`, carpeta `/ (root)` → Save. Al cabo de un minuto la app queda en `https://<usuario>.github.io/<repositorio>/`.

## Desarrollo

Es una web estática sin paso de compilación. Para probarla en local:

```bash
python3 -m http.server 8000
```

Las lecciones se escriben en `tools/lessons-src.mjs`. Después se verifican con Stockfish y se regenera `data/lessons.json`:

```bash
npm pack stockfish@18.0.8 && tar xzf stockfish-18.0.8.tgz
SF_PKG=$PWD/package node tools/build-lessons.mjs
```

Si cambias archivos de la app, sube `VERSION` en `sw.js` para que los móviles reciban la versión nueva.

## Créditos y licencias

- Motor: [Stockfish](https://stockfishchess.org) vía [stockfish.js](https://github.com/nmrugg/stockfish.js), GPLv3 (`engine/COPYING-stockfish.txt`).
- Reglas de ajedrez: [chess.js](https://github.com/jhlywa/chess.js), BSD-2.
- Piezas «cburnett» de Colin M.L. Burnett, CC BY-SA 3.0 (vía lichess).
- No está afiliada a chess.com.
