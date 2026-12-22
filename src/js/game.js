// game.js
// Estado y reglas. Depende de globals de maze.js: MAZE, TUNNEL_ROW,
// PACMAN_START, GHOST_STARTS.

const DIRS = {
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
};
const OPPOSITE = { left: 'right', right: 'left', up: 'down', down: 'up' };

const PACMAN_SPEED = 0.125; // 1/8 celda/frame -> alinea cada 8 frames

// Velocidad por tipo de fantasma (celdas/frame) y retardo de salida (frames).
const GHOST_SPEEDS = { hunter: 0.11, ambusher: 0.1, flanker: 0.1, coward: 0.09 };
const RELEASE_DELAYS = { hunter: 0, ambusher: 120, flanker: 240, coward: 360 };

// Power pellets y modo miedo.
const PELLET_SCORE = 50;
const FRIGHT_DURATION = 360; // 6 s a 60 fps
const FRIGHT_SPEED_FACTOR = 0.6;
const FRIGHT_GHOST_SCORES = [ 200, 400, 800, 1600 ]; // combo, tope en [3]

// Un fantasma esta asustado solo si esta activo y el modo miedo esta encendido.
// (Los de la pen — waiting/exiting — nunca se asustan.)
function isFrightened( game, g ) {
  return g.mode === 'active' && game.frightenedTimer > 0;
}

// Crea una partida nueva. Copia MAZE (pristino) a game.grid para poder comer
// dots sin destruir el original, y reiniciar.
function createGame() {
  const grid = MAZE.map( ( row ) => row.slice() );
  // La celda de inicio de Pacman arranca sin dot.
  grid[ PACMAN_START.y ][ PACMAN_START.x ] = 0;

  let dots = 0;
  for ( const row of grid ) for ( const v of row ) if ( v === 2 || v === 4 ) dots++;

  return {
    state: 'start',
    score: 0,
    lives: 3,
    dotsRemaining: dots,
    frightenedTimer: 0, // frames restantes del modo miedo; 0 = apagado
    eatCombo: 0,        // fantasmas comidos durante el efecto actual: 0..3
    grid,
    pacman: {
      x: PACMAN_START.x,
      y: PACMAN_START.y,
      dir: 'left',
      nextDir: null,
      speed: PACMAN_SPEED,
    },
    ghosts: GHOST_STARTS.map( ( g ) => ( {
      x: g.x,
      y: g.y,
      dir: 'up',
      speed: GHOST_SPEEDS[ g.kind ],
      kind: g.kind,
      releaseDelay: RELEASE_DELAYS[ g.kind ],
      releaseTimer: 0,
      mode: 'waiting',
      paceDir: 1,
    } ) ),
  };
}

function aligned( v ) {
  // Tolerancia 0.05 celdas (1 px a TILE=20): las velocidades 0.11 y 0.09 no
  // son 1/n, asi que el fantasma se acerca al centro de celda sin caer en el
  // exacto; con este margen decide giro cada ~9-11 frames sin atravesar muros.
  return Math.abs( v - Math.round( v ) ) < 0.05;
}

// Una celda es muro para el actor dado?
//   pacman: bloqueado por pared (1) y puerta (3)
//   ghost:  bloqueado solo por pared (1)
function isWall( grid, x, y, actor ) {
  if ( y < 0 || y >= grid.length ) return true;
  if ( x < 0 || x >= grid[ 0 ].length ) return true;
  const v = grid[ y ][ x ];
  if ( v === 1 ) return true;
  if ( v === 3 && actor === 'pacman' ) return true;
  return false;
}

// Puede el actor avanzar desde (x,y) en la direccion dir?
function canMove( grid, x, y, dir, actor ) {
  const d = DIRS[ dir ];
  if ( !d ) return false;
  const tx = x + d.x;
  const ty = y + d.y;
  // Tunel: salir por un borde en la fila del tunel siempre es valido.
  if ( ty === TUNNEL_ROW && ( tx < 0 || tx >= grid[ 0 ].length ) ) return true;
  return !isWall( grid, tx, ty, actor );
}

function wrapTunnel( a, width ) {
  if ( Math.round( a.y ) === TUNNEL_ROW ) {
    if ( a.x < 0 ) a.x += width;
    else if ( a.x >= width ) a.x -= width;
  }
}

function movePacman( game ) {
  const p = game.pacman;
  const grid = game.grid;
  const width = grid[ 0 ].length;

  if ( aligned( p.x ) && aligned( p.y ) ) {
    p.x = Math.round( p.x );
    p.y = Math.round( p.y );

    // Aplicar giro pendiente si es posible.
    if ( p.nextDir && canMove( grid, p.x, p.y, p.nextDir, 'pacman' ) ) {
      p.dir = p.nextDir;
      p.nextDir = null;
    }
    // Comer dot.
    if ( grid[ p.y ][ p.x ] === 2 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += 10;
      game.dotsRemaining--;
    }
    // Comer power pellet: activa el modo miedo y revierte a los fantasmas activos.
    if ( grid[ p.y ][ p.x ] === 4 ) {
      grid[ p.y ][ p.x ] = 0;
      game.score += PELLET_SCORE;
      game.dotsRemaining--;
      game.frightenedTimer = FRIGHT_DURATION;
      game.eatCombo = 0;
      for ( const g of game.ghosts ) {
        if ( g.mode === 'active' ) g.dir = OPPOSITE[ g.dir ];
      }
    }
    // Si no puede seguir, se detiene en la celda.
    if ( !canMove( grid, p.x, p.y, p.dir, 'pacman' ) ) return;
  }

  const d = DIRS[ p.dir ];
  p.x += d.x * p.speed;
  p.y += d.y * p.speed;
  wrapTunnel( p, width );
}

function decideGhost( game, g ) {
  const grid = game.grid;
  const p = game.pacman;

  const options = Object.keys( DIRS ).filter(
    ( dir ) => dir !== OPPOSITE[ g.dir ] && canMove( grid, g.x, g.y, dir, 'ghost' )
  );
  // Sin salida (callejon): permitir el giro de 180.
  const choices = options.length ? options : [ '' + OPPOSITE[ g.dir ] ];

  // Modo miedo: direccion al azar entre las validas; no se usa el target.
  if ( isFrightened( game, g ) ) {
    g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
    return;
  }

  const px = Math.round( p.x );
  const py = Math.round( p.y );

  // Target de decisión por tipo: hunter = casilla de Pac-Man;
  // ambusher = 4 casillas delante de Pac-Man en su dirección;
  // flanker = 2×(Pac-Man + 2 adelante) − posición del hunter;
  // coward = Pac-Man si está a más de 8 casillas, si no su esquina.
  let tx = px;
  let ty = py;
  if ( g.kind === 'ambusher' ) {
    const pd = DIRS[ p.dir ];
    tx = px + pd.x * 4;
    ty = py + pd.y * 4;
  } else if ( g.kind === 'flanker' ) {
    const pd = DIRS[ p.dir ];
    const hunter = game.ghosts.find( ( gh ) => gh.kind === 'hunter' );
    tx = 2 * ( px + pd.x * 2 ) - Math.round( hunter.x );
    ty = 2 * ( py + pd.y * 2 ) - Math.round( hunter.y );
  } else if ( g.kind === 'coward' ) {
    const dist = Math.abs( Math.round( g.x ) - px ) + Math.abs( Math.round( g.y ) - py );
    if ( dist > 8 ) {
      tx = px;
      ty = py;
    } else {
      tx = 1;
      ty = 29;
    }
  }

  if ( g.kind === 'hunter' || g.kind === 'ambusher' ||
       g.kind === 'flanker' || g.kind === 'coward' ) {
    let best = choices[ 0 ];
    let bestDist = Infinity;
    for ( const dir of choices ) {
      const d = DIRS[ dir ];
      const nx = g.x + d.x;
      const ny = g.y + d.y;
      const dist = Math.abs( nx - tx ) + Math.abs( ny - ty );
      if ( dist < bestDist ) {
        bestDist = dist;
        best = dir;
      }
    }
    g.dir = best;
  } else {
    g.dir = choices[ Math.floor( Math.random() * choices.length ) ];
  }
}

function moveGhost( game, g ) {
  const grid = game.grid;
  const width = grid[ 0 ].length;

  // Espera en la pen: pacing vertical entre las filas 13 y 15 de la columna
  // de inicio, acumulando releaseTimer hasta releaseDelay.
  if ( g.mode === 'waiting' ) {
    if ( aligned( g.x ) && aligned( g.y ) ) {
      g.x = Math.round( g.x );
      g.y = Math.round( g.y );
      if ( g.y >= 15 ) g.paceDir = -1;
      else if ( g.y <= 13 ) g.paceDir = 1;
      g.dir = g.paceDir === 1 ? 'down' : 'up';
    }
    g.releaseTimer++;
    if ( g.releaseTimer >= g.releaseDelay ) {
      g.mode = 'exiting';
      return;
    }
    const d = DIRS[ g.dir ];
    g.x += d.x * g.speed;
    g.y += d.y * g.speed;
    return;
  }

  // Salida de la pen: primero a la columna 13, luego subir hasta y <= 11.
  // Regla determinista; no pasa por decideGhost.
  if ( g.mode === 'exiting' ) {
    if ( aligned( g.x ) && aligned( g.y ) ) {
      g.x = Math.round( g.x );
      g.y = Math.round( g.y );
      if ( g.x !== 13 ) g.dir = g.x < 13 ? 'right' : 'left';
      else if ( g.y > 11 ) g.dir = 'up';
      else {
        // Ya fuera: decide ya su primer giro (up esta bloqueado por el muro
        // de la fila 10, asi que girara a izquierda/derecha en la fila 11).
        g.mode = 'active';
        decideGhost( game, g );
      }
    }
    const d = DIRS[ g.dir ];
    g.x += d.x * g.speed;
    g.y += d.y * g.speed;
    return;
  }

  if ( aligned( g.x ) && aligned( g.y ) ) {
    g.x = Math.round( g.x );
    g.y = Math.round( g.y );
    if ( g.mode === 'active' ) decideGhost( game, g );
    if ( !canMove( grid, g.x, g.y, g.dir, 'ghost' ) ) return;
  }

  // Con miedo se mueve mas lento.
  const speed = isFrightened( game, g ) ? g.speed * FRIGHT_SPEED_FACTOR : g.speed;
  const d = DIRS[ g.dir ];
  g.x += d.x * speed;
  g.y += d.y * speed;
  wrapTunnel( g, width );
}

function resetPositions( game ) {
  const p = game.pacman;
  p.x = PACMAN_START.x;
  p.y = PACMAN_START.y;
  p.dir = 'left';
  p.nextDir = null;
  // Perder una vida reinicia el modo miedo.
  game.frightenedTimer = 0;
  game.eatCombo = 0;
  game.ghosts.forEach( ( g, i ) => {
    g.x = GHOST_STARTS[ i ].x;
    g.y = GHOST_STARTS[ i ].y;
    g.dir = 'up';
    // Reinicio completo de la espera: cada vida repite la escalera de salida.
    g.mode = 'waiting';
    g.releaseTimer = 0;
    g.paceDir = 1;
  } );
}

function collides( a, b ) {
  return Math.abs( a.x - b.x ) < 0.5 && Math.abs( a.y - b.y ) < 0.5;
}

function update( game ) {
  // Decae el temporizador del modo miedo; al apagarse se limpia el combo.
  if ( game.frightenedTimer > 0 ) {
    game.frightenedTimer--;
    if ( game.frightenedTimer === 0 ) game.eatCombo = 0;
  }

  movePacman( game );
  game.ghosts.forEach( ( g ) => moveGhost( game, g ) );

  for ( let i = 0; i < game.ghosts.length; i++ ) {
    const g = game.ghosts[ i ];
    if ( !collides( game.pacman, g ) ) continue;

    // Fantasma asustado: se come (combo 200/400/800/1600) y vuelve a la pen.
    if ( isFrightened( game, g ) ) {
      game.score += FRIGHT_GHOST_SCORES[ Math.min( game.eatCombo, 3 ) ];
      game.eatCombo++;
      g.x = GHOST_STARTS[ i ].x;
      g.y = GHOST_STARTS[ i ].y;
      g.dir = 'up';
      g.mode = 'exiting'; // sale de la pen de inmediato
      continue;
    }

    game.lives--;
    if ( game.lives <= 0 ) {
      game.state = 'lost';
      return;
    }
    resetPositions( game );
    break;
  }

  if ( game.dotsRemaining <= 0 ) game.state = 'won';
}

window.createGame = createGame;
window.update = update;
window.DIRS = DIRS;
