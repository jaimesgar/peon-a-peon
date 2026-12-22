// Fuente de las lecciones. tools/build-lessons.mjs verifica cada ejercicio con
// Stockfish y genera data/lessons.json (con respuestas del rival y jugadas aceptadas).
//
// Tipos de ejercicio:
//   puzzle: { fen | moves, sol: [uci, ...] }  -> sol[0] debe ser claramente la mejor.
//            Las jugadas del rival se calculan con el motor. Se acepta también cualquier mate.
//   good:   { fen | moves, accept: [uci...] } -> se aceptan esas jugadas (verificadas como buenas).
//   quiz:   { q, options: [...], correct: índice, why }

export const lessons = [
  {
    id: 'colgadas', level: 1, bank: ['hangingPiece'],
    title: 'Piezas colgadas',
    summary: 'El error nº 1 a tu nivel: dejar piezas sin defender y no ver las del rival.',
    body: `
<p>Por debajo de 800 de Elo, la mayoría de partidas se deciden porque alguien <strong>deja una pieza sin defensa</strong> (una pieza «colgada») y el otro se la come. No hace falta saber aperturas para mejorar muchísimo: basta con dejar de regalar piezas y empezar a cobrar las que te regalan.</p>
<h3>La rutina antes de cada jugada</h3>
<ol>
<li><strong>¿Qué quiere el rival?</strong> Mira la última jugada del rival: ¿qué ataca ahora esa pieza?</li>
<li><strong>Jaques, capturas y amenazas.</strong> Repasa tus jaques y capturas posibles. ¿Hay algo gratis?</li>
<li><strong>Comprobación final.</strong> Antes de soltar la pieza: ¿la casilla a la que va está defendida? ¿Dejo algo sin defensa al moverla?</li>
</ol>
<p>Una pieza está colgada si el rival la ataca más veces de las que tú la defiendes, o si la ataca una pieza de menos valor.</p>`,
    exercises: [
      { type: 'puzzle', fen: 'rnbqkb1r/pppp1ppp/8/4n3/4P3/5N2/PPPP1PPP/RNBQKB1R w KQkq - 2 4', sol: ['f3e5'],
        prompt: 'Juegan blancas. El rival ha dejado algo sin defender. ¡Cóbralo!', hint: 'Mira qué piezas negras no tienen defensa.' },
      { type: 'puzzle', fen: 'rnbqkbnr/ppp2ppp/3p4/4p1B1/4P3/8/PPPP1PPP/RN1QKBNR b KQkq - 1 3', sol: ['d8g5'],
        prompt: 'Juegan negras. Un alfil blanco se ha metido donde no debía.', hint: 'Tu dama ve en diagonal.' },
      { type: 'puzzle', fen: 'r1bqkbnr/pppp1ppp/8/4p3/1n2P3/2P2N2/PP1P1PPP/RNBQKB1R w KQkq - 1 4', sol: ['c3b4'],
        prompt: 'Juegan blancas. El caballo negro está atacado por un peón.', hint: 'Los peones capturan en diagonal.' },
      { type: 'quiz', q: 'Tu rival acaba de mover. ¿Qué es lo PRIMERO que debes mirar?',
        options: ['Qué pieza voy a desarrollar ahora', 'Qué ataca la pieza que acaba de mover el rival', 'Cuánto tiempo me queda'], correct: 1,
        why: 'Cada jugada del rival puede crear una amenaza. Si no la miras, te comerán piezas sin que te des cuenta.' }
    ]
  },
  {
    id: 'valor', level: 1, bank: ['hangingPiece', 'trappedPiece'],
    title: 'Valor de las piezas',
    summary: 'Cuánto vale cada pieza y cómo saber si un cambio te conviene.',
    body: `
<p>Para decidir si una captura o un cambio te conviene, usa estos valores aproximados:</p>
<ul class="vals">
<li><span class="pc" data-p="wP"></span> Peón = <strong>1</strong></li>
<li><span class="pc" data-p="wN"></span> Caballo = <strong>3</strong></li>
<li><span class="pc" data-p="wB"></span> Alfil = <strong>3</strong></li>
<li><span class="pc" data-p="wR"></span> Torre = <strong>5</strong></li>
<li><span class="pc" data-p="wQ"></span> Dama = <strong>9</strong></li>
</ul>
<p>El rey no tiene valor: si lo pierdes, pierdes la partida.</p>
<h3>Cómo hacer cuentas</h3>
<p>Si capturas algo defendido, el rival te devolverá la captura. Suma lo que ganas y resta lo que pierdes. Comer un peón con la dama y perder la dama es −8.</p>
<p><strong>Regla práctica:</strong> si hay varias formas de capturar, captura primero con la pieza de <em>menos</em> valor.</p>`,
    exercises: [
      { type: 'quiz', q: '¿Cuánto vale una torre?', options: ['3', '5', '9'], correct: 1, why: 'Una torre vale unos 5 peones: más que un caballo o un alfil (3) y menos que la dama (9).' },
      { type: 'quiz', q: 'Cambias tu alfil por una torre del rival. ¿Cómo te ha ido?', options: ['Gano 2 puntos', 'Es un cambio igualado', 'Pierdo 2 puntos'], correct: 0,
        why: 'Das 3 y recibes 5. A esto se le llama «ganar la calidad».' },
      { type: 'puzzle', fen: 'r1b1k2r/ppp2ppp/2n1p3/3q4/8/2N5/PPP2PPP/R1BQK2R w KQkq - 0 10', sol: ['c3d5'],
        prompt: 'Juegan blancas. Puedes comer la dama negra de dos formas. ¿Cuál es la buena?', hint: 'Si te la devuelven, ¿qué pierdes en cada caso?' },
      { type: 'puzzle', fen: 'r1bqkb1r/pp3ppp/2p5/3Np3/2B1P3/8/PPP2PPP/R2QK2R b KQkq - 0 9', sol: ['c6d5'], minMargin: 120,
        prompt: 'Juegan negras. El caballo blanco de d5 se puede capturar. ¿Con qué?', hint: 'Captura con la pieza de menos valor.' }
    ]
  },
  {
    id: 'apertura', level: 1,
    title: 'Principios de apertura',
    summary: 'Centro, desarrollo y enroque: las tres tareas de las primeras 10 jugadas.',
    body: `
<p>No necesitas memorizar aperturas. En las primeras 10 jugadas tienes tres tareas:</p>
<ol>
<li><strong>Controla el centro</strong> con un peón: e4 o d4 (con negras, e5 o d5).</li>
<li><strong>Desarrolla las piezas menores.</strong> Saca caballos y alfiles hacia el centro. Caballos antes que alfiles suele funcionar bien.</li>
<li><strong>Enroca pronto</strong> para poner el rey a salvo y conectar las torres.</li>
</ol>
<h3>Lo que debes evitar</h3>
<ul>
<li>Sacar la dama muy pronto: el rival la ataca mientras desarrolla piezas y tú pierdes tiempo.</li>
<li>Mover la misma pieza dos veces sin necesidad.</li>
<li>Mover muchos peones de los lados (a, b, g, h).</li>
</ul>`,
    exercises: [
      { type: 'good', moves: [], accept: ['e2e4', 'd2d4'],
        prompt: 'Primera jugada con blancas: ocupa el centro con un peón.', hint: 'Los peones del centro son los de las columnas d y e.' },
      { type: 'good', moves: ['e2e4', 'e7e5'], accept: ['g1f3', 'b1c3', 'f1c4'],
        prompt: 'Juegan blancas. Desarrolla una pieza menor hacia el centro.', hint: 'Caballos y alfiles. Mejor si además atacas algo.' },
      { type: 'good', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5'], accept: ['e1g1'],
        prompt: 'Juegan blancas. Ya tienes el caballo y el alfil fuera. ¿Qué toca ahora?', hint: 'El rey todavía está en el centro.' },
      { type: 'quiz', q: 'Jugada 3: tu rival saca la dama al centro. ¿Qué es lo mejor normalmente?',
        options: ['Sacar también mi dama', 'Desarrollar una pieza atacando a su dama', 'Mover un peón de la banda'], correct: 1,
        why: 'Desarrollar una pieza con ataque te hace ganar tiempo: el rival tiene que volver a mover la dama.' }
    ]
  },
  {
    id: 'rey', level: 1, bank: ['backRankMate'],
    title: 'Rey seguro y mate del pasillo',
    summary: 'Por qué enrocar y cómo evitar (y dar) el mate en la última fila.',
    body: `
<p>Con el rey en el centro, las columnas se abren y llegan los jaques. Tras enrocar, el rey queda protegido por sus peones.</p>
<h3>El mate del pasillo</h3>
<p>Pero esos mismos peones pueden encerrar a tu rey. Si una torre o la dama rival llegan a tu primera fila y nada la cubre, es <strong>jaque mate</strong>. Es uno de los mates más frecuentes en todos los niveles.</p>
<p><strong>Solución:</strong> cuando haya calma, mueve un peón delante del rey (h3 o g3 con blancas, h6 o g6 con negras) para darle una casilla de escape. A eso se le llama «hacer luft».</p>`,
    exercises: [
      { type: 'puzzle', fen: '6k1/5ppp/8/8/8/8/5PPP/3R2K1 w - - 0 1', sol: ['d1d8'],
        prompt: 'Juegan blancas. Mate en 1.', hint: 'El rey negro está encerrado por sus propios peones.' },
      { type: 'puzzle', fen: '3r2k1/5ppp/8/8/8/8/5PPP/6K1 b - - 0 1', sol: ['d8d1'],
        prompt: 'Juegan negras. Mate en 1.', hint: 'Mira la primera fila de las blancas.' },
      { type: 'good', fen: '3r2k1/5ppp/8/8/8/2Q5/5PPP/6K1 w - - 0 1', accept: 'engine', many: true,
        prompt: 'Juegan blancas. Las negras amenazan Td1+. Evita el mate.', hint: 'Dale una salida a tu rey.' }
    ]
  },
  {
    id: 'horquilla', level: 2, bank: ['fork'],
    title: 'La horquilla',
    summary: 'Atacar dos piezas a la vez: la táctica más rentable.',
    body: `
<p>Una <strong>horquilla</strong> (o ataque doble) es una jugada que ataca dos piezas a la vez. El rival solo puede salvar una.</p>
<p>El caballo es el rey de las horquillas, porque salta y ataca en todas direcciones. Pero la dama, los peones y cualquier pieza pueden darlas.</p>
<h3>Cómo encontrarlas</h3>
<ul>
<li>Busca piezas rivales sin defender o de mucho valor (rey, dama, torres).</li>
<li>Busca una casilla desde la que tu pieza ataque a dos de ellas.</li>
<li>Si una de las piezas atacadas es el rey (jaque), la horquilla es aún más fuerte: el rival está obligado a responder al jaque.</li>
</ul>`,
    exercises: [
      { type: 'puzzle', fen: 'r3kbnr/ppp2ppp/8/1N6/8/8/PPP2PPP/4KBNR w Kkq - 0 1', sol: ['b5c7'],
        prompt: 'Juegan blancas. Gana material con el caballo.', hint: 'Jaque al rey y ataque a una torre.' },
      { type: 'puzzle', fen: '6k1/5ppp/8/8/3n4/8/5PPP/2R3K1 b - - 0 1', sol: ['d4e2'],
        prompt: 'Juegan negras. Gana la torre blanca.', hint: 'Un jaque de caballo que ataca algo más.' },
      { type: 'puzzle', fen: 'r5k1/6pp/8/8/8/8/5PPP/3Q2K1 w - - 0 1', sol: ['d1d5'],
        prompt: 'Juegan blancas. Gana la torre con la dama.', hint: 'Busca una casilla central desde la que la dama dé jaque y vea la torre a la vez.' }
    ]
  },
  {
    id: 'clavada', level: 2, bank: ['pin'],
    title: 'La clavada',
    summary: 'Cuando una pieza no se puede mover porque dejaría algo peor desprotegido.',
    body: `
<p>Una pieza está <strong>clavada</strong> cuando no puede moverse porque detrás de ella hay algo más valioso. Si detrás está el rey, ni siquiera puede moverse legalmente.</p>
<p>Las clavadas las hacen las piezas que mueven en línea: alfiles, torres y dama.</p>
<h3>Cómo aprovecharlas</h3>
<ul>
<li>Una pieza clavada es un blanco: <strong>atácala</strong> con algo de menos valor, por ejemplo un peón.</li>
<li>Clavar la dama contra el rey gana la dama.</li>
<li>Cuidado con tus propias piezas clavadas: no cuentan como defensoras.</li>
</ul>`,
    exercises: [
      { type: 'puzzle', fen: '4k3/pp3ppp/3p4/4n3/8/8/PP3PPP/4R1K1 w - - 0 1', sol: ['f2f4'],
        prompt: 'Juegan blancas. El caballo negro está clavado. Atácalo.', hint: 'Un peón puede atacar al caballo.' },
      { type: 'puzzle', fen: 'r3kb2/1pp2ppp/8/p7/8/8/3Q1PPP/4K3 b - - 0 1', sol: ['f8b4'],
        prompt: 'Juegan negras. Gana la dama blanca.', hint: 'La dama y el rey blancos están en la misma diagonal.' }
    ]
  },
  {
    id: 'mates', level: 1, bank: ['mateIn1', 'mateIn2'],
    title: 'Mates básicos',
    summary: 'El mate del pastor, la escalera con dos torres y el mate con dama.',
    body: `
<p>Saber dar mate rápido te hace ganar partidas que ya tienes ganadas, en vez de tablas o derrotas por tiempo.</p>
<h3>El mate del pastor</h3>
<p>La dama y el alfil atacan f7 (o f2), la casilla que solo defiende el rey. Te lo intentarán hacer muchas veces: si la dama rival sale a h5 o f3 y tu alfil de c4 la apoya, defiende f7.</p>
<h3>La escalera con dos torres</h3>
<p>Una torre corta una fila y la otra da jaque en la siguiente. Se van alternando hasta llevar el rey al borde.</p>
<h3>Dama y rey</h3>
<p>Lleva el rey rival al borde con la dama (a un salto de caballo de él) y acerca tu rey. <strong>Cuidado con el ahogado:</strong> si el rival no tiene ninguna jugada legal y no está en jaque, es tablas.</p>`,
    exercises: [
      { type: 'puzzle', moves: ['e2e4', 'e7e5', 'f1c4', 'b8c6', 'd1h5', 'g8f6'], sol: ['h5f7'],
        prompt: 'Juegan blancas. Las negras se han defendido mal. Mate en 1.', hint: 'f7 solo está defendido por el rey.' },
      { type: 'puzzle', fen: '6k1/1R6/8/8/8/8/8/R5K1 w - - 0 1', sol: ['a1a8'],
        prompt: 'Juegan blancas. Mate en 1 con las torres.', hint: 'Una torre ya corta la séptima fila.' },
      { type: 'puzzle', fen: '6k1/8/8/8/8/8/1R6/R5K1 w - - 0 1', sol: ['b2b7', '*', 'a1a8'],
        prompt: 'Juegan blancas. Mate en 2: la escalera.', hint: 'Primero corta la séptima fila. Después, jaque en la octava.' },
      { type: 'puzzle', fen: '7k/8/6K1/8/8/8/8/2Q5 w - - 0 1', sol: ['c1c8'],
        prompt: 'Juegan blancas. Mate en 1 con la dama.', hint: 'Tu rey ya controla las casillas de la séptima fila.' }
    ]
  },
  {
    id: 'finales', level: 3, bank: ['pawnEndgame', 'promotion'],
    title: 'Finales: convertir la ventaja',
    summary: 'Cambia piezas cuando vas ganando y lleva los peones a coronar.',
    body: `
<p>Ir ganando no es lo mismo que ganar. Muchas partidas se escapan en el final.</p>
<ul>
<li><strong>Si vas ganando material, cambia piezas</strong> (no peones). Cuantas menos piezas quedan, más pesa tu ventaja y menos opciones tiene el rival.</li>
<li><strong>En el final, el rey es una pieza de ataque.</strong> Acércalo al centro y a los peones.</li>
<li><strong>Peón pasado:</strong> un peón que ya no tiene peones rivales delante puede coronar. ¡Empújalo!</li>
<li><strong>Regla del cuadrado:</strong> traza un cuadrado desde el peón hasta la casilla de coronación. Si el rey rival no puede entrar en él, no alcanza al peón.</li>
</ul>`,
    exercises: [
      { type: 'puzzle', fen: '8/8/P7/8/8/5k2/8/6K1 w - - 0 1', sol: ['a6a7', '*', 'a7a8q'],
        prompt: 'Juegan blancas. El rey negro está demasiado lejos. Corona el peón.', hint: 'Empuja sin miedo.' },
      { type: 'quiz', q: 'Vas ganando con una torre de más. El rival te ofrece cambiar damas. ¿Qué haces?',
        options: ['Lo evito: con la dama puedo atacar más', 'Cambio: con menos piezas mi ventaja pesa más', 'Da igual'], correct: 1,
        why: 'Con ventaja material, cada cambio deja al rival con menos recursos para complicar la partida.' },
      { type: 'puzzle', fen: '3r2k1/5ppp/8/8/8/8/5PPP/3R1RK1 w - - 0 1', sol: ['d1d8'],
        prompt: 'Juegan blancas. ¿Cambias las torres? Hay algo todavía mejor.', hint: 'Mira el rey negro.' }
    ]
  },
  {
    id: 'reloj', level: 2,
    title: 'El reloj',
    summary: 'Usa bien tu tiempo: ni demasiado rápido ni perder por tiempo.',
    body: `
<p>A tu nivel suelen pasar dos cosas: se juega demasiado rápido y se regalan piezas, o se piensa tanto que se pierde por tiempo.</p>
<ul>
<li><strong>Juega partidas de 10 minutos o más.</strong> En bullet y blitz apenas hay tiempo para la rutina de las piezas colgadas. En rápidas sí.</li>
<li><strong>Apertura rápida, medio juego con calma.</strong> Las primeras jugadas siguen principios conocidos. Guarda el tiempo para los momentos con capturas y amenazas.</li>
<li><strong>Cuando quede poco tiempo, juega jugadas seguras.</strong> Y si vas ganando, simplifica.</li>
</ul>`,
    exercises: [
      { type: 'quiz', q: '¿Qué modalidad te ayuda más a mejorar ahora?', options: ['Bullet (1 min)', 'Blitz (3 min)', 'Rápidas (10 min o más)'], correct: 2,
        why: 'Con 10 minutos tienes tiempo para revisar amenazas en cada jugada, que es justo el hábito que quieres crear.' },
      { type: 'quiz', q: 'Te quedan 20 segundos y vas ganando con una dama de más. ¿Qué haces?',
        options: ['Busco el mate más bonito', 'Juego rápido y seguro, cambiando piezas si puedo', 'Me paro a pensar cada jugada'], correct: 1,
        why: 'Con poco tiempo lo importante es no perder por tiempo y no regalar nada.' }
    ]
  },  // ---------------- Nivel 2: táctica básica ----------------
  {
    id: 'enfilada', level: 2, bank: ['skewer'],
    title: 'La enfilada',
    summary: 'Como la clavada, pero al revés: atacas la pieza valiosa y cae la de detrás.',
    body: `
<p>En una <strong>enfilada</strong> atacas en línea recta a una pieza valiosa (a menudo el rey, con un jaque). Cuando se aparta, capturas la pieza que estaba detrás.</p>
<p>Es la clavada al revés: en la clavada la pieza de delante vale menos; en la enfilada vale más y está obligada a moverse.</p>
<h3>Cuándo buscarla</h3>
<ul>
<li>El rey y otra pieza rival están en la misma fila, columna o diagonal.</li>
<li>Tienes un alfil, una torre o la dama que puede ponerse en esa línea.</li>
<li>Muy frecuente en los finales, con el rey rival en el centro del tablero.</li>
</ul>`,
    exercises: [
      { type: 'puzzle', fen: '7q/8/8/4k3/8/8/6P1/2B1K3 w - - 0 1', sol: ['c1b2'],
        prompt: 'Juegan blancas. El rey y la dama negros están en la misma diagonal.', hint: 'Da jaque desde la diagonal larga.' }
    ]
  },
  {
    id: 'descubierto', level: 2, bank: ['discoveredAttack', 'doubleCheck'],
    title: 'Ataque descubierto',
    summary: 'Mueves una pieza y otra que estaba detrás ataca. Dos amenazas en una jugada.',
    body: `
<p>Un <strong>ataque descubierto</strong> ocurre cuando mueves una pieza que tapaba la línea de otra pieza tuya (alfil, torre o dama). De golpe hay dos ataques: el de la pieza que mueves y el de la que queda «descubierta».</p>
<p>Si el ataque descubierto es un jaque (<strong>jaque a la descubierta</strong>), el rival tiene que atender al rey, y la pieza que has movido puede comerse lo que quiera.</p>
<p>Si las dos piezas dan jaque a la vez es un <strong>jaque doble</strong>: el rey está obligado a moverse.</p>`,
    exercises: [
      { type: 'puzzle', fen: '4k3/8/8/2q5/4N3/8/8/4RK2 w - - 0 1', sol: ['e4c5'],
        prompt: 'Juegan blancas. Tu caballo tapa la torre. ¡Muévelo con ganancia!', hint: 'Al mover el caballo, la torre da jaque. ¿Qué puede comer el caballo?' }
    ]
  },
  {
    id: 'f7', level: 2, bank: ['attackingF2F7'],
    title: 'Trampas de apertura: f7 y f2',
    summary: 'El punto débil del enroque al principio de la partida, y cómo no caer.',
    body: `
<p>Al empezar la partida, la casilla <strong>f7</strong> (f2 para las blancas) solo la defiende el rey. Por eso muchas trampas de apertura van a por ella: el mate del pastor, el ataque Fried Liver, sacrificios de alfil en f7…</p>
<h3>Cómo defenderte</h3>
<ul>
<li>Si la dama rival y un alfil apuntan a f7, defiéndela (con la dama en e7, un caballo en f6 o g6 que tape la diagonal).</li>
<li>Desarrolla y enroca: con el rey enrocado, f7 deja de ser tan débil.</li>
<li>Cuidado con mover el peón f pronto: abre la diagonal hacia tu rey.</li>
</ul>
<h3>Cómo atacarla</h3>
<p>Alfil a c4 y caballo a g5 presionan f7. Pero no saques la dama solo para esto: si el rival se defiende bien, habrás perdido tiempo.</p>`,
    exercises: [
      { type: 'quiz', q: 'Tras 1.e4 e5 2.Ac4 Cc6 3.Dh5, ¿qué jugada defiende bien f7 y además saca una pieza?',
        options: ['3...Cf6', '3...g6', '3...De7'], correct: 2,
        why: '3...De7 defiende f7 y e5. Ojo: 3...Cf6?? pierde por mate (4.Dxf7#). Con 3...g6 echas a la dama, pero después de 4.Df3 vuelve a amenazar f7 y hay que defender con 4...Cf6.' }
    ]
  },
  {
    id: 'mate-dama', level: 2,
    title: 'Practica: mate con dama',
    summary: 'Da mate con dama y rey contra el rey solo, contra Stockfish.',
    body: `
<p>Tienes que saber dar este mate sin pensar. El método:</p>
<ol>
<li><strong>Encierra al rey con la dama</strong> a un salto de caballo de él. Así le quitas casillas sin darle jaque.</li>
<li>Repite el movimiento según el rey se va acercando al borde.</li>
<li>Cuando el rey esté en el borde, <strong>para</strong>: no aprietes más con la dama o será ahogado (tablas).</li>
<li><strong>Acerca tu rey</strong> hasta que defienda la casilla del mate y da jaque mate.</li>
</ol>`,
    exercises: [
      { type: 'drill', fen: '8/8/8/4k3/8/8/8/4K2Q w - - 0 1', goal: 'mate', maxMoves: 20,
        prompt: 'Da jaque mate en 20 jugadas o menos. Stockfish defiende al rey negro.', hint: 'Dama a un salto de caballo del rey: Dh1-f3 o similar, y luego acerca tu rey.' }
    ]
  },
  // ---------------- Nivel 3: ver más lejos ----------------
  {
    id: 'defensor', level: 3, bank: ['capturingDefender'],
    title: 'Eliminar al defensor',
    summary: 'Si una pieza está defendida, captura a quien la defiende.',
    body: `
<p>A veces una pieza rival parece segura porque otra la defiende. La idea es sencilla: <strong>captura o echa al defensor</strong>, y la pieza se queda colgada.</p>
<p>Pregúntate siempre: «¿Quién defiende esto? ¿Puedo quitarlo de en medio?». A menudo merece la pena dar un alfil por un caballo, o incluso material, si después ganas algo mayor.</p>`,
    exercises: []
  },
  {
    id: 'desviacion', level: 3, bank: ['deflection', 'attraction'],
    title: 'Desviación y atracción',
    summary: 'Obliga a una pieza a ir donde tú quieres, o a abandonar su tarea.',
    body: `
<p><strong>Desviación:</strong> una pieza rival tiene un trabajo importante (defender una casilla de mate, una pieza…). Con una captura o un jaque la obligas a moverse y abandona su tarea.</p>
<p><strong>Sobrecarga:</strong> una pieza que defiende dos cosas a la vez no puede con todo. Ataca una de ellas y la otra caerá.</p>
<p><strong>Atracción:</strong> sacrificas algo para que el rey (u otra pieza) vaya a una casilla donde puedes darle una horquilla o un mate.</p>`,
    exercises: []
  },
  {
    id: 'atrapada', level: 3, bank: ['trappedPiece'],
    title: 'Piezas atrapadas',
    summary: 'Una pieza sin casillas de escape es una pieza perdida.',
    body: `
<p>Una pieza está <strong>atrapada</strong> cuando la atacan y todas sus casillas de huida están controladas. Pasa sobre todo con:</p>
<ul>
<li>Alfiles que comen un peón en a7/h7 (o a2/h2) y se quedan encerrados con b6 o g6.</li>
<li>Caballos en el borde del tablero («caballo en la banda, mal anda»).</li>
<li>Damas que se adentran a comer peones en campo rival.</li>
</ul>
<p>Antes de comer un peón en el borde, mira si tu pieza podrá volver.</p>`,
    exercises: []
  },
  {
    id: 'oposicion', level: 3,
    title: 'La oposición: rey y peón',
    summary: 'El final más importante: cuándo un peón corona y cuándo no.',
    body: `
<p>Con rey y peón contra rey, todo depende de los reyes.</p>
<ul>
<li><strong>Oposición:</strong> los reyes están enfrentados con una casilla en medio. Quien <em>no</em> tiene que mover «tiene la oposición» y gana el pulso.</li>
<li><strong>Pon el rey delante del peón</strong>, no detrás. El peón avanza cuando el rey le ha abierto camino.</li>
<li>Si tu rey llega a la sexta fila delante del peón (tercera para las negras), ganas casi siempre (salvo con el peón de torre).</li>
</ul>`,
    exercises: [
      { type: 'quiz', q: 'Rey y peón contra rey. ¿Dónde debe ir tu rey?', options: ['Detrás del peón, empujándolo', 'Delante del peón, abriéndole camino', 'Lejos, para no molestar'], correct: 1,
        why: 'El rey delante del peón le quita casillas al rey rival y le abre paso. El peón solo avanza cuando es seguro.' },
      { type: 'drill', fen: '8/8/4k3/8/8/4K3/4P3/8 w - - 0 1', goal: 'promote', maxMoves: 30,
        prompt: 'Corona el peón contra Stockfish (y no lo pierdas ni hagas tablas).', hint: 'Primero avanza el rey delante del peón buscando la oposición. El peón va después.' }
    ]
  },
  {
    id: 'mate-torre', level: 3,
    title: 'Practica: mate con torre',
    summary: 'Torre y rey contra rey: el mate que más se escapa en partidas rápidas.',
    body: `
<p>Es más lento que con la dama, pero siempre se gana:</p>
<ol>
<li>Con la torre, <strong>corta al rey rival</strong> en una fila o columna.</li>
<li>Acerca tu rey hasta ponerlo enfrente del rey rival (oposición).</li>
<li>Entonces da jaque con la torre: el rey tiene que retroceder una fila.</li>
<li>Si el rey rival no se pone en oposición, haz una «jugada de espera» con la torre (moverla por su misma fila, lejos del rey).</li>
<li>Repite hasta llegar al borde y dar mate.</li>
</ol>`,
    exercises: [
      { type: 'drill', fen: '8/8/8/4k3/8/8/8/4K2R w - - 0 1', goal: 'mate', maxMoves: 35,
        prompt: 'Da jaque mate en 35 jugadas o menos. Stockfish defiende.', hint: 'Corta al rey con la torre (por ejemplo Th4) y acerca tu rey.' }
    ]
  },
  {
    id: 'repertorio', level: 3,
    title: 'Un repertorio sencillo',
    summary: 'Tres aperturas para jugar siempre lo mismo y entender lo que haces.',
    body: `
<p>No necesitas saber muchas aperturas. Juega siempre las mismas y aprenderás sus planes partida a partida.</p>
<h3>Con blancas: la Italiana</h3>
<p>1.e4 e5 2.Cf3 Cc6 3.Ac4: desarrollo rápido, presión sobre f7 y enroque corto. Después, c3 y d3 (o d4) para preparar el centro.</p>
<h3>Con negras contra 1.e4: 1...e5</h3>
<p>Contesta con el peón de rey, desarrolla los caballos (Cc6, Cf6), saca el alfil a c5 o e7 y enroca.</p>
<h3>Con negras contra 1.d4: 1...d5</h3>
<p>Peón a d5, caballo a f6, e6, alfil a e7 y enroque. Es una estructura sólida y fácil de jugar.</p>
<p>Practica las jugadas. Si el rival se sale de la línea, aplica los principios: centro, desarrollo y enroque.</p>`,
    exercises: [
      { type: 'line', side: 'w', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'c2c3', 'g8f6', 'd2d3', 'd7d6', 'e1g1', 'e8g8'],
        prompt: 'La Italiana con blancas. Juega las jugadas de tu repertorio.' },
      { type: 'line', side: 'b', moves: ['e2e4', 'e7e5', 'g1f3', 'b8c6', 'f1c4', 'f8c5', 'e1g1', 'g8f6', 'd2d3', 'd7d6', 'c2c3', 'e8g8'],
        prompt: 'Con negras contra 1.e4. Juega las jugadas de tu repertorio.' },
      { type: 'line', side: 'b', moves: ['d2d4', 'd7d5', 'c2c4', 'e7e6', 'b1c3', 'g8f6', 'c1g5', 'f8e7', 'e2e3', 'e8g8', 'g1f3', 'b8d7'],
        prompt: 'Con negras contra 1.d4. Juega las jugadas de tu repertorio.' }
    ]
  },
  // ---------------- Nivel 4: jugar con un plan ----------------
  {
    id: 'calculo', level: 4, bank: ['mateIn2', 'mateIn3'],
    title: 'Calcular: jugadas candidatas',
    summary: 'Cómo pensar cuando hay jaques y capturas: candidatas, respuestas y comprobación.',
    body: `
<p>A partir de unos 1000 de Elo, las partidas se deciden calculando dos o tres jugadas. Un método sencillo:</p>
<ol>
<li><strong>Haz una lista de candidatas:</strong> todos tus jaques, capturas y amenazas. Las jugadas forzantes primero.</li>
<li><strong>Para cada una, busca la mejor respuesta del rival</strong>, no la que te gustaría que jugara.</li>
<li><strong>Cuenta el material</strong> al final de la línea. Si ganas, juega. Si no, pasa a la siguiente candidata.</li>
<li>Antes de jugar, <strong>repasa la posición final</strong>: ¿se te ha olvidado algún jaque del rival?</li>
</ol>
<p>Los problemas de mate en 2 y en 3 son el mejor entrenamiento: todas las jugadas son forzantes.</p>`,
    exercises: [
      { type: 'quiz', q: 'Estás buscando la mejor jugada. ¿Qué miras primero?', options: ['Jugadas que mejoran mis piezas', 'Jaques, capturas y amenazas', 'Movimientos de peón'], correct: 1,
        why: 'Las jugadas forzantes limitan las respuestas del rival y son las que deciden las partidas a tu nivel.' }
    ]
  },
  {
    id: 'columnas', level: 4,
    title: 'Torres: columnas abiertas y séptima',
    summary: 'Dónde colocar las torres para que hagan algo.',
    body: `
<p>Las torres son las últimas piezas en entrar en juego. Para que sean útiles:</p>
<ul>
<li><strong>Conecta las torres</strong>: tras desarrollar las piezas menores y enrocar, deja la primera fila libre para que se defiendan entre ellas.</li>
<li><strong>Ponlas en columnas abiertas</strong> (sin peones) o semiabiertas (sin peones tuyos).</li>
<li><strong>La séptima fila</strong>: una torre en la séptima ataca peones y encierra al rey. Dos torres en la séptima suelen ganar.</li>
<li>Dos torres juntas en la misma columna («doblar torres») multiplican la presión.</li>
</ul>`,
    exercises: [
      { type: 'good', fen: 'r4rk1/pp3ppp/2p1bn2/8/8/2N1B3/PPP2PPP/R4RK1 w - - 0 14', accept: ['a1d1', 'f1d1', 'f1e1'],
        prompt: 'Juegan blancas. Las columnas d y e están abiertas. Pon una torre a trabajar.', hint: 'Mueve una torre a una columna sin peones.' },
      { type: 'quiz', q: '¿Cuál es normalmente la mejor fila para una torre en el campo rival?', options: ['La quinta', 'La séptima (segunda para las negras)', 'La octava'], correct: 1,
        why: 'En la séptima la torre ataca los peones que aún no se han movido y encierra al rey en la última fila.' }
    ]
  },
  {
    id: 'plan', level: 4,
    title: 'Qué hacer cuando no hay táctica',
    summary: 'Un plan sencillo para el medio juego: mejora tu peor pieza.',
    body: `
<p>Muchas veces no hay ninguna táctica. En lugar de mover sin rumbo, sigue este orden:</p>
<ol>
<li><strong>Seguridad:</strong> ¿mi rey está a salvo? ¿Tengo algo colgado?</li>
<li><strong>Mejora tu peor pieza:</strong> busca la pieza que menos hace (un alfil tapado por tus peones, un caballo en la banda, una torre sin columna) y llévala a una casilla mejor.</li>
<li><strong>Ataca debilidades:</strong> peones aislados o retrasados, casillas que el rival ya no puede defender con peones, un rey sin protección.</li>
<li><strong>Cambia las piezas buenas del rival</strong> y conserva las tuyas.</li>
</ol>
<p>Un caballo en una casilla central donde ningún peón rival puede echarlo (un «puesto avanzado») vale tanto como una torre.</p>`,
    exercises: [
      { type: 'quiz', q: 'No hay jaques, capturas ni amenazas. ¿Qué haces?', options: ['Muevo un peón cualquiera', 'Mejoro la pieza que menos está haciendo', 'Saco la dama a atacar'], correct: 1,
        why: 'Activar tus piezas es el plan más fiable cuando la posición está tranquila.' },
      { type: 'quiz', q: '¿Qué es un puesto avanzado?', options: ['Una casilla en campo rival donde ningún peón rival puede atacar a tu pieza', 'Cualquier casilla del centro', 'La casilla de coronación'], correct: 0,
        why: 'Una pieza (sobre todo un caballo) en un puesto avanzado no se puede echar con peones y molesta durante toda la partida.' }
    ]
  },
  {
    id: 'finales-torre', level: 4, bank: ['rookEndgame'],
    title: 'Finales de torres',
    summary: 'Los finales más frecuentes: torre activa y torre detrás del peón pasado.',
    body: `
<p>La mitad de los finales que jugarás tienen torres. Tres ideas:</p>
<ul>
<li><strong>Torre activa:</strong> una torre que ataca vale mucho más que una que defiende. Mejor perder un peón que tener la torre atada.</li>
<li><strong>Torre detrás del peón pasado</strong>, tanto del tuyo (lo empuja) como del rival (lo frena y gana fuerza según avanza).</li>
<li><strong>Corta al rey rival</strong> con la torre para que no llegue a tus peones.</li>
</ul>`,
    exercises: [
      { type: 'quiz', q: 'Tienes un peón pasado en la columna a. ¿Dónde pones tu torre?', options: ['Delante del peón', 'Detrás del peón', 'Al lado del peón'], correct: 1,
        why: 'Detrás del peón, la torre lo apoya en cada paso y gana movilidad según el peón avanza.' }
    ]
  },
  {
    id: 'pasado', level: 4, bank: ['advancedPawn', 'promotion'],
    title: 'El peón pasado',
    summary: 'Crea peones pasados, empújalos y frena los del rival.',
    body: `
<p>Un <strong>peón pasado</strong> no tiene peones rivales delante ni en las columnas de al lado. Nada puede pararlo salvo las piezas.</p>
<ul>
<li>«Los peones pasados deben empujarse»: cada paso obliga al rival a vigilarlo más.</li>
<li>Para frenar un peón pasado rival, <strong>bloquéalo</strong> con una pieza delante, mejor un caballo.</li>
<li>Si tienes más peones en un flanco, avánzalos juntos para crear un pasado.</li>
<li>Un peón pasado lejano (en el otro flanco) distrae al rey rival mientras tu rey se come el resto.</li>
</ul>`,
    exercises: [
      { type: 'quiz', q: 'El rival tiene un peón pasado peligroso. ¿Con qué pieza lo bloqueas mejor?', options: ['Con un caballo', 'Con la dama', 'Con el rey en el otro flanco'], correct: 0,
        why: 'El caballo bloquea bien porque sigue atacando casillas aunque esté delante del peón, y vale menos que la dama.' }
    ]
  }
];
