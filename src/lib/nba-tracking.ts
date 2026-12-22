import type { NbaRaw } from "./types";

export type TrackingLine = Record<string, number>;

type Role = "hub" | "creator" | "spacer" | "wing" | "rim" | "big" | "guard";

function unit(id: string, salt: number): number {
  let hash = salt >>> 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 33 + id.charCodeAt(i)) >>> 0;
  return (hash % 1000) / 1000;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function round(value: number, digits = 3): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

const ROLE_BY_NAME: Record<string, Role> = {
  "Nikola Jokic": "hub",
  "Domantas Sabonis": "hub",
  "Alperen Sengun": "hub",
  "Bam Adebayo": "hub",
  "Josh Giddey": "hub",
  "Trae Young": "creator",
  "Luka Doncic": "creator",
  "James Harden": "creator",
  "Tyrese Haliburton": "creator",
  "Shai Gilgeous-Alexander": "creator",
  "Cade Cunningham": "creator",
  "LaMelo Ball": "creator",
  "Jalen Brunson": "creator",
  "Ja Morant": "creator",
  "Stephen Curry": "spacer",
  "Damian Lillard": "spacer",
  "Lauri Markkanen": "spacer",
  "Tyler Herro": "spacer",
  "Anfernee Simons": "spacer",
  "Devin Booker": "spacer",
  "Kevin Durant": "spacer",
  "Buddy Hield": "spacer",
  "Jayson Tatum": "wing",
  "Jaylen Brown": "wing",
  "Jaren Jackson Jr.": "wing",
  "Scottie Barnes": "wing",
  "LeBron James": "wing",
  "Franz Wagner": "wing",
  "Brandon Miller": "wing",
  "Draymond Green": "wing",
  "OG Anunoby": "wing",
  "Victor Wembanyama": "rim",
  "Walker Kessler": "rim",
  "Chet Holmgren": "rim",
  "Evan Mobley": "rim",
  "Nic Claxton": "rim",
  "Alex Sarr": "rim",
  "Ivica Zubac": "big",
  "Jalen Duren": "big",
  "Karl-Anthony Towns": "big",
  "Joel Embiid": "big",
};

function roleFor(player: NbaRaw): Role {
  if (ROLE_BY_NAME[player.name]) return ROLE_BY_NAME[player.name];
  if (player.pos === "C" || player.pos.endsWith("C")) return "big";
  if (player.pos === "G" || player.pos.startsWith("G")) return "guard";
  return "wing";
}

const BASE: Record<Role, TrackingLine> = {
  hub: {
    boxOff: 4.8, boxDef: 1.6, oSwing: 3.4, dSwing: 1.1,
    oTs: 3.2, oTov: 1.8, oReb: 1.4, dTs: 0.8, dTov: 0.4, dReb: 2.4,
    stovPct: 0.072, ownMiss: 0.092, teamMiss: 0.078,
    potAst36: 12.4, astEfg: 0.612, passTov: 0.108, onBall: 0.31, pa1m: 0.46, rimAst36: 3.6,
    creationFreq: 0.34, spacingFreq: 0.16, transitionFreq: 0.14, finishingFreq: 0.36,
    creationRts: 0.018, spacingRts: -0.006, transitionRts: 0.028, finishingRts: 0.022,
    dfga36: 11.4, dfgDiff: -0.018, foulPct: 0.092, rimDfga36: 6.1, rimDiff: -0.034,
    drbPct: 0.278, lballs36: 1.3, offFouls36: 0.42, stopPct: 0.132, rFtov: -0.2, defl36: 1.8,
  },
  creator: {
    boxOff: 4.2, boxDef: 0.4, oSwing: 3.1, dSwing: 0.2,
    oTs: 2.4, oTov: 0.6, oReb: -0.8, dTs: 0.1, dTov: 1.1, dReb: -0.9,
    stovPct: 0.098, ownMiss: 0.034, teamMiss: 0.026,
    potAst36: 10.6, astEfg: 0.574, passTov: 0.142, onBall: 0.38, pa1m: 0.39, rimAst36: 1.9,
    creationFreq: 0.42, spacingFreq: 0.22, transitionFreq: 0.18, finishingFreq: 0.18,
    creationRts: 0.004, spacingRts: 0.008, transitionRts: 0.024, finishingRts: 0.006,
    dfga36: 8.4, dfgDiff: 0.012, foulPct: 0.086, rimDfga36: 2.1, rimDiff: 0.014,
    drbPct: 0.118, lballs36: 0.7, offFouls36: 0.78, stopPct: 0.092, rFtov: 0.3, defl36: 2.4,
  },
  spacer: {
    boxOff: 3.1, boxDef: 0.2, oSwing: 2.2, dSwing: 0.1,
    oTs: 2.8, oTov: 1.2, oReb: -0.4, dTs: 0.2, dTov: 0.6, dReb: -0.3,
    stovPct: 0.068, ownMiss: 0.038, teamMiss: 0.03,
    potAst36: 6.4, astEfg: 0.588, passTov: 0.104, onBall: 0.24, pa1m: 0.24, rimAst36: 0.8,
    creationFreq: 0.22, spacingFreq: 0.4, transitionFreq: 0.16, finishingFreq: 0.22,
    creationRts: -0.004, spacingRts: 0.032, transitionRts: 0.03, finishingRts: 0.01,
    dfga36: 8.8, dfgDiff: 0.006, foulPct: 0.074, rimDfga36: 2.4, rimDiff: 0.008,
    drbPct: 0.142, lballs36: 0.8, offFouls36: 0.48, stopPct: 0.098, rFtov: 0.1, defl36: 2.2,
  },
  wing: {
    boxOff: 2.6, boxDef: 1.5, oSwing: 1.8, dSwing: 1.2,
    oTs: 1.1, oTov: 0.8, oReb: 0.4, dTs: 1.1, dTov: 1.3, dReb: 0.6,
    stovPct: 0.078, ownMiss: 0.064, teamMiss: 0.052,
    potAst36: 5.8, astEfg: 0.556, passTov: 0.112, onBall: 0.2, pa1m: 0.22, rimAst36: 1.1,
    creationFreq: 0.24, spacingFreq: 0.3, transitionFreq: 0.16, finishingFreq: 0.3,
    creationRts: -0.006, spacingRts: 0.014, transitionRts: 0.022, finishingRts: 0.012,
    dfga36: 10.6, dfgDiff: -0.016, foulPct: 0.08, rimDfga36: 3.6, rimDiff: -0.012,
    drbPct: 0.176, lballs36: 1.0, offFouls36: 0.4, stopPct: 0.124, rFtov: 0.4, defl36: 3.6,
  },
  rim: {
    boxOff: 1.8, boxDef: 3.4, oSwing: 1.2, dSwing: 2.8,
    oTs: 0.6, oTov: 0.4, oReb: 2.1, dTs: 2.8, dTov: 0.7, dReb: 2.6,
    stovPct: 0.084, ownMiss: 0.118, teamMiss: 0.096,
    potAst36: 3.6, astEfg: 0.542, passTov: 0.118, onBall: 0.12, pa1m: 0.14, rimAst36: 1.4,
    creationFreq: 0.12, spacingFreq: 0.14, transitionFreq: 0.16, finishingFreq: 0.58,
    creationRts: -0.012, spacingRts: -0.018, transitionRts: 0.026, finishingRts: 0.034,
    dfga36: 13.2, dfgDiff: -0.048, foulPct: 0.108, rimDfga36: 7.9, rimDiff: -0.072,
    drbPct: 0.268, lballs36: 1.5, offFouls36: 0.28, stopPct: 0.186, rFtov: 0.2, defl36: 2.1,
  },
  big: {
    boxOff: 2.2, boxDef: 2.1, oSwing: 1.5, dSwing: 1.6,
    oTs: 1.4, oTov: 0.5, oReb: 1.8, dTs: 1.4, dTov: 0.3, dReb: 2.0,
    stovPct: 0.08, ownMiss: 0.108, teamMiss: 0.086,
    potAst36: 4.4, astEfg: 0.548, passTov: 0.116, onBall: 0.14, pa1m: 0.16, rimAst36: 1.7,
    creationFreq: 0.14, spacingFreq: 0.12, transitionFreq: 0.14, finishingFreq: 0.6,
    creationRts: -0.01, spacingRts: -0.014, transitionRts: 0.02, finishingRts: 0.028,
    dfga36: 12.1, dfgDiff: -0.024, foulPct: 0.112, rimDfga36: 6.6, rimDiff: -0.036,
    drbPct: 0.246, lballs36: 1.4, offFouls36: 0.3, stopPct: 0.148, rFtov: 0.0, defl36: 1.6,
  },
  guard: {
    boxOff: 2.4, boxDef: 0.6, oSwing: 1.6, dSwing: 0.4,
    oTs: 0.8, oTov: 0.7, oReb: -0.6, dTs: 0.3, dTov: 0.9, dReb: -0.5,
    stovPct: 0.086, ownMiss: 0.036, teamMiss: 0.028,
    potAst36: 7.2, astEfg: 0.56, passTov: 0.124, onBall: 0.28, pa1m: 0.27, rimAst36: 1.2,
    creationFreq: 0.3, spacingFreq: 0.28, transitionFreq: 0.18, finishingFreq: 0.24,
    creationRts: -0.002, spacingRts: 0.01, transitionRts: 0.02, finishingRts: 0.004,
    dfga36: 8.6, dfgDiff: 0.008, foulPct: 0.082, rimDfga36: 2.3, rimDiff: 0.01,
    drbPct: 0.124, lballs36: 0.75, offFouls36: 0.56, stopPct: 0.1, rFtov: 0.2, defl36: 2.6,
  },
};

const STAR: Record<string, Partial<TrackingLine>> = {
  "Nikola Jokic": {
    boxOff: 6.4, boxDef: 1.9, oSwing: 5.1, dSwing: 1.4,
    potAst36: 15.2, rimAst36: 4.8, pa1m: 0.54, onBall: 0.37, astEfg: 0.638,
    creationFreq: 0.4, spacingFreq: 0.14, transitionFreq: 0.12, finishingFreq: 0.34,
    creationRts: 0.036, drbPct: 0.318, ownMiss: 0.104, teamMiss: 0.09,
  },
  "Victor Wembanyama": {
    boxOff: 2.4, boxDef: 4.6, oSwing: 1.6, dSwing: 3.8,
    rimDiff: -0.098, dfgDiff: -0.064, stopPct: 0.228, rimDfga36: 8.8, dfga36: 14.1,
    drbPct: 0.292, finishingRts: 0.041,
  },
  "Stephen Curry": {
    boxOff: 5.2, spacingFreq: 0.46, creationFreq: 0.24, transitionFreq: 0.14, finishingFreq: 0.16,
    spacingRts: 0.048, potAst36: 8.1, onBall: 0.33, defl36: 2.3,
  },
  "Trae Young": {
    potAst36: 13.4, pa1m: 0.48, onBall: 0.42, rimAst36: 2.4, creationFreq: 0.46,
    spacingFreq: 0.2, transitionFreq: 0.18, finishingFreq: 0.16, passTov: 0.138,
  },
  "Shai Gilgeous-Alexander": {
    boxOff: 5.6, creationFreq: 0.44, offFouls36: 0.92, stovPct: 0.074, potAst36: 9.4,
  },
  "Draymond Green": {
    defl36: 4.1, dTov: 1.8, stopPct: 0.142, potAst36: 8.6, boxDef: 2.6,
  },
  "Jayson Tatum": { defl36: 3.8, spacingFreq: 0.34, spacingRts: 0.018 },
  "Jaren Jackson Jr.": { defl36: 3.5, rimDiff: -0.041, stopPct: 0.156, boxDef: 2.8 },
};

function jitter(id: string, salt: number, span: number): number {
  return (unit(id, salt) - 0.5) * span;
}

export function sampleTracking(player: NbaRaw, rates: Record<string, number>): TrackingLine {
  const role = roleFor(player);
  const base = { ...BASE[role], ...STAR[player.name] };
  const line: TrackingLine = {};
  let salt = 1;
  for (const [key, raw] of Object.entries(base)) {
    const value = raw ?? 0;
    const span = Math.abs(value) >= 1 ? 0.35 : Math.abs(value) >= 0.2 ? 0.018 : 0.008;
    line[key] = value + jitter(player.id, salt, span);
    salt += 1;
  }

  const freqKeys = ["creationFreq", "spacingFreq", "transitionFreq", "finishingFreq"] as const;
  const freqTotal = freqKeys.reduce((sum, key) => sum + Math.max(0.06, line[key]), 0);
  for (const key of freqKeys) line[key] = round(Math.max(0.06, line[key]) / freqTotal, 3);

  line.boxOff = round(line.boxOff + ((rates.rts ?? 0) * 8), 1);
  line.boxDef = round(line.boxDef, 1);
  line.boxNet = round(line.boxOff + line.boxDef - 3.6, 1);
  line.oSwing = round(line.oSwing, 1);
  line.dSwing = round(line.dSwing, 1);
  line.netSwing = round(line.oSwing + line.dSwing - 2.8, 1);

  for (const key of ["oTs", "oTov", "oReb", "dTs", "dTov", "dReb", "potAst36", "rimAst36", "dfga36", "rimDfga36", "lballs36", "offFouls36", "defl36", "rFtov"]) {
    line[key] = round(line[key], 1);
  }
  line.pa1m = round(line.pa1m, 2);
  for (const key of ["stovPct", "ownMiss", "teamMiss", "astEfg", "passTov", "onBall", "creationRts", "spacingRts", "transitionRts", "finishingRts", "dfgDiff", "foulPct", "rimDiff", "drbPct", "stopPct"]) {
    line[key] = round(clamp(line[key], key.endsWith("Diff") || key.endsWith("Rts") || key === "rFtov" ? -0.2 : 0.01, key.endsWith("Diff") || key.endsWith("Rts") ? 0.12 : 0.7), 3);
  }
  line.dfgDiff = round(clamp((base.dfgDiff ?? 0) + jitter(player.id, 80, 0.006), -0.09, 0.04), 3);
  line.rimDiff = round(clamp((base.rimDiff ?? 0) + jitter(player.id, 81, 0.006), -0.12, 0.04), 3);
  line.creationRts = round(clamp((base.creationRts ?? 0) + jitter(player.id, 82, 0.008), -0.04, 0.06), 3);
  line.spacingRts = round(clamp((base.spacingRts ?? 0) + jitter(player.id, 83, 0.008), -0.05, 0.07), 3);
  line.transitionRts = round(clamp((base.transitionRts ?? 0) + jitter(player.id, 84, 0.008), -0.03, 0.06), 3);
  line.finishingRts = round(clamp((base.finishingRts ?? 0) + jitter(player.id, 85, 0.008), -0.03, 0.06), 3);
  return line;
}
