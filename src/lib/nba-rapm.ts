import { RAPM_LAMBDA } from "./nba-plays";

export type RapmObservation = {
  offense: string[];
  defense: string[];
  margin: number;
  poss: number;
};

export type RapmRow = {
  id: string;
  rapm: number;
  poss: number;
};

/** Ridge regression of possession margin on player indicators. Offense is +1, defense is -1. */
export function ridgeRapm(observations: RapmObservation[], lambda = RAPM_LAMBDA): RapmRow[] {
  const ids = [...new Set(observations.flatMap((row) => [...row.offense, ...row.defense]))].sort();
  if (ids.length < 2) return [];
  const index = new Map(ids.map((id, slot) => [id, slot]));
  const n = ids.length;
  const xtwx = Array.from({ length: n }, () => Array<number>(n).fill(0));
  const xtwy = Array<number>(n).fill(0);
  const poss = Array<number>(n).fill(0);

  for (const row of observations) {
    if (!(row.poss > 0) || !Number.isFinite(row.margin)) continue;
    const weight = row.poss;
    const active: Array<{ slot: number; sign: number }> = [];
    for (const id of row.offense) {
      const slot = index.get(id);
      if (slot == null) continue;
      active.push({ slot, sign: 1 });
      poss[slot] += row.poss;
    }
    for (const id of row.defense) {
      const slot = index.get(id);
      if (slot == null) continue;
      active.push({ slot, sign: -1 });
      poss[slot] += row.poss;
    }
    for (const left of active) {
      xtwy[left.slot] += weight * left.sign * row.margin;
      for (const right of active) xtwx[left.slot][right.slot] += weight * left.sign * right.sign;
    }
  }

  for (let i = 0; i < n; i += 1) xtwx[i][i] += lambda;
  const beta = solve(xtwx, xtwy);
  if (!beta) return [];
  return ids.map((id, slot) => ({
    id,
    rapm: Math.round(beta[slot] * 10) / 10,
    poss: Math.round(poss[slot]),
  }));
}

function solve(matrix: number[][], vector: number[]): number[] | null {
  const n = vector.length;
  const a = matrix.map((row, i) => [...row, vector[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) {
      if (Math.abs(a[row][col]) > Math.abs(a[pivot][col])) pivot = row;
    }
    if (Math.abs(a[pivot][col]) < 1e-9) return null;
    if (pivot !== col) {
      const swap = a[col];
      a[col] = a[pivot];
      a[pivot] = swap;
    }
    const diag = a[col][col];
    for (let j = col; j <= n; j += 1) a[col][j] /= diag;
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const factor = a[row][col];
      if (!factor) continue;
      for (let j = col; j <= n; j += 1) a[row][j] -= factor * a[col][j];
    }
  }
  return a.map((row) => row[n]);
}
