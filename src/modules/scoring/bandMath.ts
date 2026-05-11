export function roundToNearestHalfBand(value: number): number { return Math.round(value * 2) / 2; }
export function average(values: number[]): number { return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : 0; }
export function clampBand(value: number): number { return Math.max(0, Math.min(9, roundToNearestHalfBand(value))); }
