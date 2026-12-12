// Screenshot scenes (?shot=start|play|deep|end&seed=N): each stages a real
// moment of the game — the same world, renderer, and rules, walked partway
// along the true solution so the map, clock, and counters tell the story.

import { findPath } from './maze.js';
import { SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN } from './render.js';

function walkAlongSolution(world, fraction) {
  const state = world.state;
  const path = findPath(
    state.maze,
    state.entrance.x,
    state.entrance.y,
    state.gate.x,
    state.gate.y,
  ) || [];
  const stop = Math.max(1, Math.floor(path.length * fraction));
  for (let i = 0; i < stop; i += 1) {
    const cell = path[i];
    state.player.x = cell.x;
    state.player.y = cell.y;
    state.player.cellX = cell.x;
    state.player.cellY = cell.y;
    state.player.targetX = cell.x;
    state.player.targetY = cell.y;
    state.steps += 1;
    state.totalSteps += 1;
    world.markExplored();
  }
  state.path = path.slice(stop, stop + 7);
  state.player.facing = 1;
  return path;
}

function pretendCollected(world, shards, gems) {
  const state = world.state;
  state.shards.slice(0, shards).forEach((shard) => {
    shard.taken = true;
  });
  state.shardsHeld = shards;
  state.gems.slice(0, gems).forEach((gem) => {
    gem.taken = true;
  });
  state.gemsHeld = gems;
}

export function stageShot(name, world) {
  const state = world.state;
  if (name === 'start') {
    walkAlongSolution(world, 0.3);
    pretendCollected(world, 1, 2);
    state.time = 41;
    state.score = 350;
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'deep') {
    world.loadDepth(2);
    walkAlongSolution(world, 0.52);
    pretendCollected(world, 2, 5);
    state.time = 132;
    state.totalTime = 421;
    state.score = 2875;
    state.hearts = 2;
    world.setMessage('Moon Shard 2 of 3');
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'end') {
    world.loadDepth(2);
    walkAlongSolution(world, 0.96);
    pretendCollected(world, 3, 8);
    state.gateOpen = true;
    state.time = 188;
    state.totalTime = 512;
    state.score = 4950;
    state.hearts = 2;
    return { screen: SCREEN_WIN, best: 4950 };
  }
  // Default: mid-run on the first depth.
  walkAlongSolution(world, 0.46);
  pretendCollected(world, 2, 3);
  state.time = 83;
  state.totalTime = 83;
  state.score = 650;
  world.setMessage('Moon Shard 2 of 3');
  return { screen: SCREEN_PLAY, best: 0 };
}
