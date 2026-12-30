import { segment } from './segment'

self.onmessage = ({ data: { id, px, w, h } }: MessageEvent<{ id: number; px: Uint8ClampedArray; w: number; h: number }>) => {
  const wall = segment(px, w, h)
  self.postMessage({ id, wall }, { transfer: [wall.labels.buffer] })
}
