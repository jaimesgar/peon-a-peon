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
    id: 'colgadas',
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
    id: 'valor',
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
    id: 'apertura',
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
    id: 'rey',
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
    id: 'horquilla',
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
    id: 'clavada',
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
    id: 'mates',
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
    id: 'finales',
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
    id: 'reloj',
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
  }
];
