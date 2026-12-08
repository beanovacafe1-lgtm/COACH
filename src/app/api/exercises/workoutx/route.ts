import { workoutX, workoutXId, workoutXTargets } from '../../../workoutx-server'
import type { Muscle } from '../../../../engines/learning'

type Entry = {id?:string;name?:string;equipment?:string;instructions?:string[];tips?:string[];counterpartId?:string;media?:{mp4?:string;poster?:string}}
const https = (value?:string) => {
  const url = URL.parse(value ?? '')
  return url?.protocol === 'https:' && !url.username && !url.password ? url.href : undefined
}
const strings = (list:unknown) => Array.isArray(list) ? list.filter((item):item is string=>typeof item === 'string').slice(0,20) : []

export async function GET(request:Request) {
  const params = new URL(request.url).searchParams
  const name = params.get('name')?.trim()
  const muscle = params.get('muscle')
  const id = params.get('id')
  if (id ? !workoutXId.test(id) : name ? name.length < 3 || name.length > 80 : !muscle || !Object.hasOwn(workoutXTargets,muscle)) {
    return Response.json({results:[]},{status:400})
  }
  try {
    if (id) {
      const entry = await workoutX('exercises/'+id) as Entry | null
      if (!entry?.name || entry.id !== id) return Response.json({exercise:null})
      return Response.json({exercise:{name:entry.name,video:https(entry.media?.mp4),poster:https(entry.media?.poster),steps:strings(entry.instructions),tips:strings(entry.tips)}},{headers:{'Cache-Control':'no-store'}})
    }
    const query = new URLSearchParams({limit:'8'})
    if (name) query.set('name',name)
    else query.set('target',workoutXTargets[muscle as Muscle])
    const data = await workoutX('exercises',query) as {results?:Entry[]}|null
    const seen = new Set<string>()
    const results = (data?.results ?? []).flatMap(item=>{
      if (!item.id || !workoutXId.test(item.id) || !item.name || seen.has(item.id)) return []
      seen.add(item.id)
      if (item.counterpartId) seen.add(item.counterpartId)
      return [{id:item.id,name:item.name,equipment:item.equipment ?? '',steps:strings(item.instructions)}]
    })
    return Response.json({results})
  } catch {
    return Response.json(id ? {exercise:null} : {results:[]},{status:502})
  }
}


