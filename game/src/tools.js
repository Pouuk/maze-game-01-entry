// The tools: what each one does, what it costs, and how the player carries it. Tools are
// the run's route-changers — a bomb opens a wall the maze never offered, a key opens a door,
// oil widens the lantern, and a compass points at the exit for a while.

export const TOOL_DEFS = {
  bomb: {
    name: 'Bomb',
    key: 'B',
    blurb: 'Blast one wall beside you',
    color: '#f97316',
    max: 9,
  },
  key: {
    name: 'Key',
    key: 'auto',
    blurb: 'Opens one locked door',
    color: '#7dd3fc',
    max: 9,
  },
  oil: {
    name: 'Lantern oil',
    key: 'L',
    blurb: 'Wider light for 20s',
    color: '#f2c94c',
    max: 9,
  },
  compass: {
    name: 'Compass',
    key: 'C',
    blurb: 'Points at the exit for 12s',
    color: '#a5b4fc',
    max: 9,
  },
};

/** A fresh, empty inventory. */
export function createInventory() {
  return { bomb: 0, key: 0, oil: 0, compass: 0 };
}

/** Add one `kind` to the inventory (capped); returns true when it fit. */
export function giveTool(inventory, kind) {
  const def = TOOL_DEFS[kind];
  if (!def || inventory[kind] >= def.max) return false;
  inventory[kind] += 1;
  return true;
}

/** Spend one `kind` from the inventory; returns true when one was there. */
export function spendTool(inventory, kind) {
  if (!inventory[kind] || inventory[kind] <= 0) return false;
  inventory[kind] -= 1;
  return true;
}
