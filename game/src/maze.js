// Labyrinth growth and wayfinding. A maze is a grid of cells; each cell keeps
// a wall bitmask (N=1, E=2, S=4, W=8). Generation carves a spanning tree with
// an iterative backtracker, then braids loops by knocking through extra walls
// at dead ends, so a chased keeper always has a second way round.

export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

export const DIRS = [
  { dx: 0, dy: -1, bit: NORTH, opposite: SOUTH, name: 'north' },
  { dx: 1, dy: 0, bit: EAST, opposite: WEST, name: 'east' },
  { dx: 0, dy: 1, bit: SOUTH, opposite: NORTH, name: 'south' },
  { dx: -1, dy: 0, bit: WEST, opposite: EAST, name: 'west' },
];

export function generateMaze(cols, rows, braid, random) {
  const walls = new Uint8Array(cols * rows).fill(15);
  const visited = new Uint8Array(cols * rows);
  const stack = [0];
  visited[0] = 1;
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const cx = current % cols;
    const cy = Math.floor(current / cols);
    const options = [];
    for (const dir of DIRS) {
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      if (!visited[ny * cols + nx]) options.push(dir);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[random.int(options.length)];
    const next = (cy + dir.dy) * cols + (cx + dir.dx);
    walls[current] &= ~dir.bit;
    walls[next] &= ~dir.opposite;
    visited[next] = 1;
    stack.push(next);
  }
  braidLoops(walls, cols, rows, braid, random);
  return { cols, rows, walls };
}

function braidLoops(walls, cols, rows, braid, random) {
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      const cell = walls[y * cols + x];
      const open = DIRS.filter((dir) => !(cell & dir.bit)).length;
      if (open !== 1 || random() > braid) continue;
      const closed = DIRS.filter((dir) => {
        const nx = x + dir.dx;
        const ny = y + dir.dy;
        return (cell & dir.bit) && nx >= 0 && ny >= 0 && nx < cols && ny < rows;
      });
      if (closed.length === 0) continue;
      const dir = closed[random.int(closed.length)];
      walls[y * cols + x] &= ~dir.bit;
      walls[(y + dir.dy) * cols + (x + dir.dx)] &= ~dir.opposite;
    }
  }
}

// Breadth-first distances from one cell: the backbone for placing the gate,
// the shards, and every wisp's hunting route.
export function distances(maze, sx, sy) {
  const { cols, rows, walls } = maze;
  const dist = new Int32Array(cols * rows).fill(-1);
  const queue = [sy * cols + sx];
  dist[sy * cols + sx] = 0;
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    const cx = current % cols;
    const cy = Math.floor(current / cols);
    for (const dir of DIRS) {
      if (walls[current] & dir.bit) continue;
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = ny * cols + nx;
      if (dist[next] !== -1) continue;
      dist[next] = dist[current] + 1;
      queue.push(next);
    }
  }
  return dist;
}

// The shortest corridor path between two cells, as a list of cells to walk
// through (excluding the start, including the goal), or null when sealed.
export function findPath(maze, sx, sy, gx, gy) {
  const { cols, rows, walls } = maze;
  const cameFrom = new Int32Array(cols * rows).fill(-2);
  const queue = [sy * cols + sx];
  cameFrom[sy * cols + sx] = -1;
  for (let head = 0; head < queue.length; head += 1) {
    const current = queue[head];
    if (current === gy * cols + gx) break;
    const cx = current % cols;
    const cy = Math.floor(current / cols);
    for (const dir of DIRS) {
      if (walls[current] & dir.bit) continue;
      const nx = cx + dir.dx;
      const ny = cy + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const next = ny * cols + nx;
      if (cameFrom[next] !== -2) continue;
      cameFrom[next] = current;
      queue.push(next);
    }
  }
  const goal = gy * cols + gx;
  if (cameFrom[goal] === -2) return null;
  const path = [];
  for (let at = goal; at !== -1; at = cameFrom[at]) {
    path.push({ x: at % cols, y: Math.floor(at / cols) });
  }
  path.reverse();
  path.shift();
  return path;
}

export function openNeighbours(maze, x, y) {
  const cell = maze.walls[y * maze.cols + x];
  return DIRS.filter((dir) => !(cell & dir.bit));
}

export function farthestCell(maze, dist) {
  let best = 0;
  for (let i = 1; i < dist.length; i += 1) {
    if (dist[i] > dist[best]) best = i;
  }
  return { x: best % maze.cols, y: Math.floor(best / maze.cols), dist: dist[best] };
}
