# Peón a Peón

Entrenador de ajedrez gratuito que funciona en el navegador del móvil:

- **Descarga tus partidas** de chess.com (API pública, sin contraseña).
- **Las analiza con Stockfish** en tu propio dispositivo: precisión, imprecisiones, errores y errores graves, con una explicación sencilla de cada fallo (pieza colgada, mate permitido, material que no cobraste…).
- **Plan de estudio en 4 niveles** (400 → 1200): 24 lecciones con ejercicios verificados con Stockfish.
- **Problemas tácticos** (unos 9.000, de la base de datos pública de Lichess) con tu propio rating, que se adapta a tu nivel, y filtro por tema.
- **Finales contra Stockfish**: mate con dama, mate con torre y rey y peón contra rey.
- **Repertorio de aperturas** para practicar jugada a jugada.
- **Entrenamiento de hoy** con racha de días.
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

Los problemas se eligen del CSV de Lichess con:

```bash
curl -s https://database.lichess.org/lichess_db_puzzle.csv.zst | python3 tools/pick-puzzles.py data/puzzles.json
node tools/check-puzzles.mjs data/puzzles.json
```

Si cambias archivos de la app, sube `VERSION` en `sw.js` para que los móviles reciban la versión nueva.

## Créditos y licencias

- Motor: [Stockfish](https://stockfishchess.org) vía [stockfish.js](https://github.com/nmrugg/stockfish.js), GPLv3 (`engine/COPYING-stockfish.txt`).
- Reglas de ajedrez: [chess.js](https://github.com/jhlywa/chess.js), BSD-2.
- Piezas «cburnett» de Colin M.L. Burnett, CC BY-SA 3.0 (vía lichess).
- Problemas: [base de datos de Lichess](https://database.lichess.org/#puzzles), dominio público (CC0).
- No está afiliada a chess.com ni a Lichess.
