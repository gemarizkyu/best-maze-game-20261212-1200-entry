// The rules of the labyrinth, with no drawing in it: the keeper's smooth
// cell-to-cell walk, Moon Shards that unseal the gate, gems, patrolling
// wisps that hunt by corridor distance, hearts, the clock, and the step
// counter. step() reports what happened as event flags for sound and sparks.

import { DEPTHS, EXPLORE_RADIUS, HEARTS, PLAYER_SPEED, SCORE, SHARDS_PER_DEPTH } from './config.js';
import { distances, farthestCell, findPath, generateMaze, openNeighbours } from './maze.js';
import { makeRandom } from './random.js';

export const EV_STEP = 1;
export const EV_GEM = 2;
export const EV_SHARD = 4;
export const EV_GATE = 8;
export const EV_HURT = 16;
export const EV_CLEAR = 32;
export const EV_OVER = 64;
export const EV_WISP_NEAR = 128;

function spreadCells(maze, dist, count, minDist, taken, random) {
  const pool = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const d = dist[y * maze.cols + x];
      if (d >= minDist && !taken.has(y * maze.cols + x)) pool.push({ x, y, d });
    }
  }
  random.shuffle(pool);
  pool.sort((a, b) => b.d - a.d);
  const chosen = [];
  for (const cell of pool) {
    if (chosen.length >= count) break;
    const crowded = chosen.some((c) => Math.abs(c.x - cell.x) + Math.abs(c.y - cell.y) < 6);
    if (!crowded) chosen.push(cell);
  }
  for (const cell of pool) {
    if (chosen.length >= count) break;
    if (!chosen.includes(cell)) chosen.push(cell);
  }
  return chosen;
}

export function createWorld(seed) {
  const state = {
    seed,
    depthIndex: 0,
    maze: null,
    entrance: { x: 0, y: 0 },
    gate: { x: 0, y: 0 },
    shards: [],
    gems: [],
    wisps: [],
    explored: null,
    exploredCount: 0,
    player: { x: 0, y: 0, cellX: 0, cellY: 0, targetX: 0, targetY: 0, facing: 1, invulnerable: 0, moving: false },
    path: [],
    hearts: HEARTS,
    score: 0,
    shardsHeld: 0,
    gemsHeld: 0,
    steps: 0,
    totalSteps: 0,
    time: 0,
    totalTime: 0,
    gateOpen: false,
    finished: false,
    message: '',
    messageTime: 0,
    wispWarned: 0,
  };
  let random = makeRandom(seed);

  function loadDepth(index) {
    const spec = DEPTHS[index];
    state.depthIndex = index;
    random = makeRandom(seed + index * 7919);
    state.maze = generateMaze(spec.cols, spec.rows, spec.braid, random);
    state.entrance = { x: 0, y: spec.rows - 1 };
    const dist = distances(state.maze, state.entrance.x, state.entrance.y);
    const far = farthestCell(state.maze, dist);
    state.gate = { x: far.x, y: far.y };
    const taken = new Set([
      state.entrance.y * spec.cols + state.entrance.x,
      state.gate.y * spec.cols + state.gate.x,
    ]);
    const shardCells = spreadCells(state.maze, dist, SHARDS_PER_DEPTH, Math.floor(far.dist * 0.35), taken, random);
    shardCells.forEach((c) => taken.add(c.y * spec.cols + c.x));
    state.shards = shardCells.map((c) => ({ x: c.x, y: c.y, taken: false }));
    const gemCells = spreadCells(state.maze, dist, spec.gems, 4, taken, random);
    state.gems = gemCells.map((c) => ({ x: c.x, y: c.y, taken: false }));
    state.explored = new Uint8Array(spec.cols * spec.rows);
    state.exploredCount = 0;
    state.shardsHeld = 0;
    state.gateOpen = false;
    state.steps = 0;
    state.time = 0;
    state.path = [];
    state.finished = false;
    placeKeeperAtEntrance();
    state.wisps = [];
    const wispCells = spreadCells(state.maze, dist, spec.wisps, Math.floor(far.dist * 0.45), taken, random);
    wispCells.forEach((c, i) => {
      state.wisps.push({
        x: c.x, y: c.y, cellX: c.x, cellY: c.y, targetX: c.x, targetY: c.y,
        path: [], repath: i * 0.23, speed: 2.45 + index * 0.32 + i * 0.07, phase: random() * 6.28,
      });
    });
    markExplored();
    setMessage(`${spec.name} — find ${SHARDS_PER_DEPTH} Moon Shards`);
  }

  function placeKeeperAtEntrance() {
    const p = state.player;
    p.x = state.entrance.x;
    p.y = state.entrance.y;
    p.cellX = state.entrance.x;
    p.cellY = state.entrance.y;
    p.targetX = p.cellX;
    p.targetY = p.cellY;
    p.moving = false;
  }

  function setMessage(text) {
    state.message = text;
    state.messageTime = 3.4;
  }

  function markExplored() {
    const { cols, rows } = state.maze;
    const px = state.player.cellX;
    const py = state.player.cellY;
    const r = Math.ceil(EXPLORE_RADIUS);
    for (let y = Math.max(0, py - r); y <= Math.min(rows - 1, py + r); y += 1) {
      for (let x = Math.max(0, px - r); x <= Math.min(cols - 1, px + r); x += 1) {
        if (Math.hypot(x - px, y - py) > EXPLORE_RADIUS) continue;
        const at = y * cols + x;
        if (!state.explored[at]) {
          state.explored[at] = 1;
          state.exploredCount += 1;
        }
      }
    }
  }

  function canWalk(x, y, dir) {
    return openNeighbours(state.maze, x, y).some((d) => d.dx === dir.dx && d.dy === dir.dy);
  }

  function walkTo(cell) {
    if (!cell) return false;
    const { cols, rows } = state.maze;
    if (cell.x < 0 || cell.y < 0 || cell.x >= cols || cell.y >= rows) return false;
    const path = findPath(state.maze, state.player.targetX, state.player.targetY, cell.x, cell.y);
    if (!path || path.length === 0) return false;
    state.path = path;
    return true;
  }

  function moveActor(actor, dt, speed) {
    const dx = actor.targetX - actor.x;
    const dy = actor.targetY - actor.y;
    const gap = Math.hypot(dx, dy);
    const travel = speed * dt;
    if (gap <= travel || gap === 0) {
      actor.x = actor.targetX;
      actor.y = actor.targetY;
      actor.cellX = actor.targetX;
      actor.cellY = actor.targetY;
      return true;
    }
    actor.x += (dx / gap) * travel;
    actor.y += (dy / gap) * travel;
    return false;
  }

  function collectAt(x, y) {
    let events = 0;
    for (const gem of state.gems) {
      if (!gem.taken && gem.x === x && gem.y === y) {
        gem.taken = true;
        state.gemsHeld += 1;
        state.score += SCORE.gem;
        events |= EV_GEM;
      }
    }
    for (const shard of state.shards) {
      if (!shard.taken && shard.x === x && shard.y === y) {
        shard.taken = true;
        state.shardsHeld += 1;
        state.score += SCORE.shard;
        events |= EV_SHARD;
        if (state.shardsHeld >= SHARDS_PER_DEPTH) {
          state.gateOpen = true;
          events |= EV_GATE;
          setMessage('The Moon Gate is open — follow its beacon!');
        } else {
          setMessage(`Moon Shard ${state.shardsHeld} of ${SHARDS_PER_DEPTH}`);
        }
      }
    }
    return events;
  }

  function stepKeeper(dt, direction) {
    let events = 0;
    const p = state.player;
    if (p.invulnerable > 0) p.invulnerable = Math.max(0, p.invulnerable - dt);
    if (p.x === p.targetX && p.y === p.targetY) {
      let next = null;
      if (direction && canWalk(p.cellX, p.cellY, direction)) {
        next = { x: p.cellX + direction.dx, y: p.cellY + direction.dy };
        state.path = [];
      } else if (state.path.length > 0) {
        next = state.path.shift();
      }
      if (next) {
        p.targetX = next.x;
        p.targetY = next.y;
        if (next.x !== p.cellX) p.facing = next.x > p.cellX ? 1 : -1;
        p.moving = true;
      } else {
        p.moving = false;
      }
    }
    if (p.moving && moveActor(p, dt, PLAYER_SPEED)) {
      state.steps += 1;
      state.totalSteps += 1;
      events |= EV_STEP;
      markExplored();
      events |= collectAt(p.cellX, p.cellY);
      if (state.gateOpen && p.cellX === state.gate.x && p.cellY === state.gate.y) {
        events |= finishDepth();
      } else if (!state.gateOpen && p.cellX === state.gate.x && p.cellY === state.gate.y) {
        setMessage(`The gate is sealed — ${SHARDS_PER_DEPTH - state.shardsHeld} shard(s) still missing`);
      }
    }
    return events;
  }

  function finishDepth() {
    const spec = DEPTHS[state.depthIndex];
    const parBonus = Math.max(0, Math.floor(spec.par - state.time)) * SCORE.parSecond;
    state.score += SCORE.depth + parBonus;
    state.finished = true;
    return EV_CLEAR;
  }

  function stepWisps(dt) {
    let events = 0;
    const p = state.player;
    for (const wisp of state.wisps) {
      wisp.repath -= dt;
      const settled = wisp.x === wisp.targetX && wisp.y === wisp.targetY;
      if (settled && (wisp.path.length === 0 || wisp.repath <= 0)) {
        const dist = distances(state.maze, wisp.cellX, wisp.cellY);
        const toKeeper = dist[p.cellY * state.maze.cols + p.cellX];
        if (toKeeper !== -1 && toKeeper <= 9) {
          wisp.path = findPath(state.maze, wisp.cellX, wisp.cellY, p.cellX, p.cellY) || [];
          if (toKeeper <= 4 && state.wispWarned <= 0) {
            events |= EV_WISP_NEAR;
            state.wispWarned = 2.5;
          }
        } else {
          const roam = spreadCells(state.maze, dist, 1, 6, new Set(), random);
          if (roam.length > 0) {
            wisp.path = findPath(state.maze, wisp.cellX, wisp.cellY, roam[0].x, roam[0].y) || [];
          }
        }
        wisp.repath = 0.55;
      }
      if (settled && wisp.path.length > 0) {
        const next = wisp.path.shift();
        wisp.targetX = next.x;
        wisp.targetY = next.y;
      }
      moveActor(wisp, dt, wisp.speed);
      const touching = Math.hypot(wisp.x - p.x, wisp.y - p.y) < 0.46;
      if (touching && p.invulnerable === 0 && !state.finished) {
        state.hearts -= 1;
        events |= EV_HURT;
        if (state.hearts <= 0) {
          events |= EV_OVER;
        } else {
          setMessage('A wisp snuffed your lantern — back to the entrance!');
          placeKeeperAtEntrance();
          state.path = [];
          p.invulnerable = 2.2;
          markExplored();
        }
      }
    }
    if (state.wispWarned > 0) state.wispWarned -= dt;
    return events;
  }

  function step(dt, direction) {
    if (state.finished) return 0;
    state.time += dt;
    state.totalTime += dt;
    if (state.messageTime > 0) state.messageTime -= dt;
    let events = stepKeeper(dt, direction);
    events |= stepWisps(dt);
    return events;
  }

  function newRun() {
    state.hearts = HEARTS;
    state.score = 0;
    state.gemsHeld = 0;
    state.totalSteps = 0;
    state.totalTime = 0;
    loadDepth(0);
  }

  function nextDepth() {
    if (state.depthIndex + 1 >= DEPTHS.length) return false;
    loadDepth(state.depthIndex + 1);
    return true;
  }

  function exploredFraction() {
    return state.exploredCount / (state.maze.cols * state.maze.rows);
  }

  newRun();
  return { state, step, walkTo, newRun, nextDepth, loadDepth, exploredFraction, setMessage, markExplored };
}
