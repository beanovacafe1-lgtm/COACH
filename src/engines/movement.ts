import { projectedAngle, type Landmark } from './biomechanics'

type Joint = readonly [label: string, first: number, vertex: number, last: number]
const bodyJoints: readonly Joint[] = [
  ['Left shoulder', 13, 11, 23], ['Right shoulder', 14, 12, 24],
  ['Left elbow', 11, 13, 15], ['Right elbow', 12, 14, 16],
  ['Left wrist', 13, 15, 19], ['Right wrist', 14, 16, 20],
  ['Left hip', 11, 23, 25], ['Right hip', 12, 24, 26],
  ['Left knee', 23, 25, 27], ['Right knee', 24, 26, 28],
  ['Left ankle', 25, 27, 31], ['Right ankle', 26, 28, 32],
]
const fingerJoints: readonly Joint[] = [
  ['Thumb', 2, 3, 4], ['Index', 5, 6, 7], ['Middle', 9, 10, 11],
  ['Ring', 13, 14, 15], ['Little', 17, 18, 19],
]

export type Reading = { label: string; value: number | null; low: number | null; high: number | null }

function angles(points: readonly Landmark[], joints: readonly Joint[], width: number, height: number, minimumVisibility: number) {
  return joints.map(([label, first, vertex, last]) => ({
    label,
    value: projectedAngle(points, [first, vertex, last], width, height, minimumVisibility),
  }))
}

export function bodyAngles(points: readonly Landmark[], width: number, height: number) {
  return angles(points, bodyJoints, width, height, .75)
}

export function handAngles(points: readonly Landmark[], width: number, height: number) {
  // Hand Landmarker reports detection confidence, but does not report per-joint visibility.
  return angles(points.map(({x, y}) => ({x, y, visibility: 1})), fingerJoints, width, height, 1)
}

export function updateRange(previous: Reading | undefined, label: string, value: number | null): Reading {
  return {
    label, value,
    low: value === null ? previous?.low ?? null : Math.min(previous?.low ?? value, value),
    high: value === null ? previous?.high ?? null : Math.max(previous?.high ?? value, value),
  }
}


