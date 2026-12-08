import type { Muscle } from '../engines/learning'

const base = 'https://api.workoutxapp.com/v2/'
export const workoutXId = /^ex_[A-Za-z0-9]{1,40}$/
export const workoutXTargets: Record<Muscle,string> = {
  chest:'pectorals', shoulders:'delts', biceps:'biceps', triceps:'triceps',
  forearms:'forearms', abs:'abs', obliques:'abs', quads:'quads', calves:'calves',
  traps:'traps', lats:'lats', lowerBack:'spine', glutes:'glutes', hamstrings:'hamstrings', adductors:'adductors',
}

export async function workoutX(path:string, params?:URLSearchParams) {
  const key = process.env.WORKOUTX_API_KEY
  if (!key) return null
  const url = new URL(path,base)
  if (params) url.search = params.toString()
  const response = await fetch(url,{headers:{'X-WorkoutX-Key':key,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500)})
  if (!response.ok) return null
  return response.json()
}

