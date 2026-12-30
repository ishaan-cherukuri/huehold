export interface Color { L: number; a: number; b: number }

export const NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Teal', 'Blue', 'Purple', 'Pink', 'Brown', 'Black', 'Gray', 'White'] as const
export type Name = (typeof NAMES)[number]

const GRAY = 0.024 // below this much color, hue is noise
export const chroma = (c: Color) => Math.hypot(c.a, c.b)
const hue = (c: Color) => ((Math.atan2(c.b, c.a) * 180) / Math.PI + 360) % 360

export function nameOf(c: Color): Name {
  const C = chroma(c), H = hue(c)
  // Pale tints are nearly always bare wall or chalk, while dark holds keep a readable hue.
  if (C < GRAY || (c.L > 0.55 && C < 0.045)) return c.L < 0.42 ? 'Black' : c.L > 0.84 ? 'White' : 'Gray'
  if (H >= 338 || H < 14) return c.L < 0.42 && H < 90 ? 'Red' : 'Pink'
  if (H < 34) return c.L > 0.72 ? 'Pink' : 'Red'
  if (H < 76) return C < 0.1 && c.L < 0.62 ? 'Brown' : 'Orange'
  if (H < 112) return 'Yellow'
  if (H < 175) return 'Green'
  if (H < 215) return 'Teal'
  if (H < 278) return 'Blue'
  if (H < 338) return 'Purple'
  return 'Pink'
}

/** How different two hold colors are. Up to 1 is a match and up to MAYBE is a close call. */
export const MAYBE = 1.5
export function difference(seed: Color, c: Color): number {
  const cs = chroma(seed), cc = chroma(c), dL = seed.L - c.L
  if (cs < GRAY) return Math.hypot(dL / 0.13, Math.max(0, cc - GRAY) / 0.01)
  if (cc < GRAY * 0.8) return 9
  const turn = Math.abs(((hue(seed) - hue(c) + 540) % 360) - 180)
  // Hue is less certain in washed-out color, and lighting shifts lightness far more than hue.
  const tinge = cs > 0.08 && cc < 0.036 ? 0.8 : 0 // gray things reflect a hint of the bright hold beside them
  return tinge + Math.hypot(turn / (12 + 0.5 / Math.min(cs, cc)), (cs - cc) / 0.16, dL / 0.42)
}

/** Is this patch what chalk looks like on that hold: paler, and either colorless or a tint of it? */
export function chalkOn(patch: Color, hold: Color): boolean {
  const turn = Math.abs(((hue(patch) - hue(hold) + 540) % 360) - 180)
  return patch.L > hold.L && chroma(patch) < chroma(hold) && (chroma(patch) < 0.045 || turn < 40)
}
