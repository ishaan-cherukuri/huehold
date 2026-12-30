import type { Name } from './color'

// Each color gets its own tape doodle, so it can be recognised without seeing the color.
const INK = '#1b1a17'
const line = (d: string) => `<path d="${d}" fill="none" stroke="${INK}" stroke-width="2.4"/>`
const DOODLE: Record<Name, string> = {
  Red: line('M4 4l8 8M12 4l-8 8'),
  Orange: line('M-2 10L10 -2M2 18L18 2M-2 26L26 -2'),
  Yellow: `<circle cx="8" cy="8" r="3" fill="${INK}"/>`,
  Green: `<path d="M8 3l5 9H3z" fill="${INK}"/>`,
  Teal: line('M0 5q4-5 8 0t8 0M0 13q4-5 8 0t8 0'),
  Blue: line('M0 4h16M0 12h16'),
  Purple: `<path d="M0 0h8v8H0zM8 8h8v8H8z" fill="${INK}"/>`,
  Pink: `<circle cx="8" cy="8" r="4.5" fill="none" stroke="${INK}" stroke-width="2.4"/>`,
  Brown: line('M4 0v16M12 0v16'),
  Black: `<path d="M0 0h16v16H0z" fill="${INK}"/>`,
  Gray: `<path d="M2 2h2v2H2zM10 10h2v2h-2z" fill="${INK}"/>`,
  White: '',
}
export const tape = (name: Name) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16">${DOODLE[name]}</svg>`)}")`
