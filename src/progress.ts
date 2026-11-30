export function clamp01(value: number): number { return Math.min(1, Math.max(0, value)); }
export function progressAt(scroll: number, start: number, distance: number): number {
  return distance > 0 ? clamp01((scroll - start) / distance) : 0;
}
export function scrollAt(progress: number, start: number, distance: number): number {
  return start + clamp01(progress) * Math.max(0, distance);
}
export function primaryDelta(x: number, y: number): number {
  return Math.abs(x) > Math.abs(y) ? x : y;
}
export type JourneyState = {
  progress: number;
  entrance: number;
  pointer: { x: number; y: number };
  reduced: boolean;
  visible: boolean;
};
