import { projectedAngle, type Landmark } from './biomechanics'
import type { ExerciseId } from './exercise'

export const ready = 'Tracking clear'
export const missing = 'Point the camera at yourself and step back until your joints are visible.'

export function checkFraming(points: readonly Landmark[], exercise: ExerciseId, side: 'Left' | 'Right', width: number, height: number) {
  const offset = side === 'Left' ? 0 : 1
  const joints = exercise === 'curl' || exercise === 'bench' || exercise === 'row' ? [11, 13, 15] : exercise === 'deadlift' ? [11, 23, 25] : exercise === 'squat' || exercise === 'lunge' ? [11, 23, 25, 27] : [11, 13, 15, 23, 27]
  const tracked = joints.map(index => points[index + offset])
  if (tracked.some(point => !point || ![point.x, point.y].every(Number.isFinite) || (point.visibility ?? 0) < .75)) return missing
  if (tracked.some(point => point.x < .04 || point.x > .96 || point.y < .04 || point.y > .96)) return 'Step back a little. Keep your joints away from the edges of the frame.'
  const shoulder = points[11 + offset]
  const opposite = points[12 - offset]
  const hip = points[23 + offset]
  if (hip && opposite && (hip.visibility ?? 0) >= .75 && (opposite.visibility ?? 0) >= .75) {
    const torso = Math.hypot((shoulder.x - hip.x) * width, (shoulder.y - hip.y) * height)
    if (torso > 0 && Math.abs(shoulder.x - opposite.x) * width > torso * .72) {
      return 'Turn a little more sideways to the camera.'
    }
  }
  return ready
}

export function exerciseObservation(points: readonly Landmark[], exercise: ExerciseId, side: 'Left' | 'Right', width: number, height: number) {
  if (exercise !== 'pushup') return ''
  const offset = side === 'Left' ? 0 : 1
  const hipAngle = projectedAngle(points, [11 + offset, 23 + offset, 27 + offset], width, height, .75)
  return hipAngle !== null && hipAngle < 150 ? 'Bring your hips closer to a straight line between your shoulders and ankles.' : ''
}




