export type Landmark = {x:number; y:number; visibility?:number}

export function projectedAngle(points: readonly Landmark[], indexes: readonly [number,number,number], width:number, height:number, minimumVisibility:number): number | null {
  if (![width,height].every(value => Number.isFinite(value) && value > 0)) return null
  const landmarks = indexes.map(index => points[index])
  if (landmarks.some(point => !point || ![point.x,point.y,point.visibility].every(Number.isFinite) || (point.visibility ?? 0) < minimumVisibility)) return null
  const [first, joint, last] = landmarks
  const ax = (first.x - joint.x) * width
  const ay = (first.y - joint.y) * height
  const bx = (last.x - joint.x) * width
  const by = (last.y - joint.y) * height
  if (Math.hypot(ax,ay) < 1 || Math.hypot(bx,by) < 1) return null
  return Math.atan2(Math.abs(ax * by - ay * bx), ax * bx + ay * by) * 180 / Math.PI
}



