/** Site identity. Update `socialHandle` after a handle is claimed. */
export const BRAND = {
  name: "Pace & Pitch",
  watermark: "Pace&Pitch",
  /** Display handle. Social platforms do not allow "&" in @handles. */
  socialHandle: "pacenpitch",
  socialHandleAlt: "paceandpitch",
  tagline: "An NBA and MLB almanac built from public formulas.",
} as const;

export function socialLabel(): string {
  return `@${BRAND.socialHandle}`;
}
