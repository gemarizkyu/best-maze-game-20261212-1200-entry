// Boot and the one loop: fixed-step simulation, screens (title, play, pause,
// depth cleared, game over, victory), sound cues, and spark bursts wired to
// the world's event flags. ?seed=N regrows the same labyrinth; ?shot=NAME
// stages a screenshot scene and sets window.__shotReady when painted.

import { createAudio } from './audio.js';
import { BEST_KEY, PALETTE, STEP_SECONDS } from './config.js';
import { ACT_CONFIRM, ACT_HELP, ACT_MUTE, ACT_PAUSE, ACT_RESTART, createInput } from './input.js';
import {
  SCREEN_CLEAR,
  SCREEN_OVER,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  SCREEN_WIN,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';
import {
  EV_CLEAR,
  EV_GATE,
  EV_GEM,
  EV_HURT,
  EV_OVER,
  EV_SHARD,
  EV_STEP,
  EV_WISP_NEAR,
  createWorld,
} from './world.js';

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const shot = params.get('shot');

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(seed);
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Private windows may refuse storage; the best then lasts this visit.
  }
}

function announce(text) {
  status.textContent = text;
}

if (shot) {
  const scene = stageShot(shot, world);
  let painted = 0;
  const paint = () => {
    renderer.draw(world, scene.screen, scene.best, null, false, 12.5);
    painted += 1;
    if (painted < 3) requestAnimationFrame(paint);
    else window.__shotReady = true;
  };
  requestAnimationFrame(paint);
} else {
  runGame();
}

function runGame() {
  const input = createInput(canvas, (x, y) => renderer.cellAtPoint(world.state, x, y));
  let screen = SCREEN_TITLE;
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();
  let helpShown = false;

  function beginRun() {
    world.newRun();
    screen = SCREEN_PLAY;
    audio.unlock();
    announce('Depth 1. Find 3 Moon Shards to unseal the Moon Gate.');
  }

  function finishRun(won) {
    if (world.state.score > best) {
      best = world.state.score;
      saveBest(best);
    }
    screen = won ? SCREEN_WIN : SCREEN_OVER;
    if (won) audio.victory();
    else audio.gameOver();
    announce(won ? 'You escaped through the Moon Gate.' : 'The lantern went out.');
  }

  function reactTo(events) {
    const state = world.state;
    const p = state.player;
    if (events & EV_STEP) audio.step();
    if (events & EV_GEM) {
      audio.gem();
      renderer.burstAtCell(state, p.cellX, p.cellY, PALETTE.gem, 12);
    }
    if (events & EV_SHARD) {
      audio.shard(state.shardsHeld - 1);
      renderer.burstAtCell(state, p.cellX, p.cellY, PALETTE.shard, 26);
      announce(`Moon Shard ${state.shardsHeld} of 3.`);
    }
    if (events & EV_GATE) {
      audio.gateOpen();
      renderer.burstAtCell(state, state.gate.x, state.gate.y, PALETTE.shard, 42);
      announce('The Moon Gate is open.');
    }
    if (events & EV_WISP_NEAR) audio.wispNear();
    if (events & EV_HURT) {
      audio.hurt();
      renderer.burstAtCell(state, p.cellX, p.cellY, PALETTE.wisp, 30);
      announce(`A wisp snuffed your lantern. ${state.hearts} heart(s) left.`);
    }
    if (events & EV_CLEAR) {
      audio.depthClear();
      renderer.burstAtCell(state, state.gate.x, state.gate.y, PALETTE.gold, 48);
      if (state.depthIndex >= 2) finishRun(true);
      else {
        screen = SCREEN_CLEAR;
        announce('Depth cleared.');
      }
    }
    if (events & EV_OVER) finishRun(false);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACT_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off.' : 'Sound on.');
    }
    if (actions & ACT_HELP) helpShown = !helpShown;
    if (screen === SCREEN_TITLE && (actions & ACT_CONFIRM)) beginRun();
    else if (screen === SCREEN_PLAY) {
      if (actions & ACT_PAUSE) {
        screen = SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & ACT_RESTART) {
        world.loadDepth(world.state.depthIndex);
        announce('Depth restarted.');
      } else if (click) {
        audio.unlock();
        world.walkTo(click);
      }
    } else if (screen === SCREEN_PAUSED && (actions & (ACT_PAUSE | ACT_CONFIRM))) {
      screen = SCREEN_PLAY;
      announce('Walking on.');
    } else if (screen === SCREEN_CLEAR && (actions & ACT_CONFIRM)) {
      world.nextDepth();
      screen = SCREEN_PLAY;
      announce(`Depth ${world.state.depthIndex + 1}.`);
    } else if ((screen === SCREEN_OVER || screen === SCREEN_WIN) && (actions & ACT_CONFIRM)) {
      beginRun();
    }
  }

  function frame(nowMs) {
    requestAnimationFrame(frame);
    const now = nowMs / 1000;
    const elapsed = Math.min((nowMs - last) / 1000, 0.25);
    last = nowMs;
    handleActions();
    if (screen === SCREEN_PLAY) {
      accumulator += elapsed;
      while (accumulator >= STEP_SECONDS && screen === SCREEN_PLAY) {
        const events = world.step(STEP_SECONDS, input.direction());
        if (events) reactTo(events);
        accumulator -= STEP_SECONDS;
      }
    } else {
      accumulator = 0;
    }
    renderer.stepParticles(elapsed);
    renderer.draw(world, helpShown && screen === SCREEN_PLAY ? SCREEN_PAUSED : screen, best, input.hover(), audio.isMuted(), now);
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) screen = SCREEN_PAUSED;
  });
  requestAnimationFrame(frame);
}
