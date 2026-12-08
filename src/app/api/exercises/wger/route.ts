import { muscles, type Muscle } from '../../../../engines/learning'

const muscleIds: Partial<Record<Muscle, readonly number[]>> = {
  chest:[4], shoulders:[2], biceps:[1,13], triceps:[5], abs:[6], obliques:[14],
  quads:[10], calves:[7,15], traps:[9], lats:[12], glutes:[8], hamstrings:[11],
}
type WgerMedia = {image?:string;video?:string;is_main?:boolean;license?:number;license_author?:string}

function demonstration(items: WgerMedia[] = [], type: 'video' | 'image') {
  for (const item of [...items].sort((a,b) => Number(!!b.is_main) - Number(!!a.is_main))) {
    const url = URL.parse(item[type] ?? '', 'https://wger.de')
    if (url?.origin !== 'https://wger.de' || !url.pathname.startsWith('/media/') || !Number.isInteger(item.license)) continue
    return {url:url.href, type, author:item.license_author ?? '', licenseUrl:'https://wger.de/api/v2/license/' + item.license + '/'}
  }
}

type WgerExercise = {
  images?:WgerMedia[]
  videos?:WgerMedia[]
  id:number
  muscles?:{id:number}[]
  muscles_secondary?:{id:number}[]
  equipment?:{name:string}[]
  translations?:{language:number;name:string;description_source?:string;license?:number;license_author?:string}[]
  license?:{id:number;short_name:string;url:string}
  license_author?:string
}

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams
  const group = params.get('muscle')
  const query = params.get('name')?.trim()
  if (query ? query.length < 2 || query.length > 80 : !group || !Object.hasOwn(muscles,group)) return Response.json({error:'Unknown muscle group'},{status:400})
  const ids = muscleIds[group as Muscle]
  if (!query && !ids) return Response.json({results:[],supported:false})
  try {
    const filters = query ? [['name__exact',query] as const] : ['muscles','muscles_secondary'].flatMap(field => (ids ?? []).map(id => [field,String(id)] as const))
    const responses = await Promise.allSettled(filters.map(async ([field,id]) => {
      const url = new URL('https://wger.de/api/v2/exerciseinfo/')
      url.search = new URLSearchParams({[field]:id,language:'en',limit:'12'}).toString()
      const response = await fetch(url,{headers:{Accept:'application/json'},next:{revalidate:3600},signal:AbortSignal.timeout(5500)})
      if (!response.ok) throw Error('wger returned ' + response.status)
      const payload = await response.json()
      if (!Array.isArray(payload?.results)) throw Error('Missing exercise results')
      return payload.results as WgerExercise[]
    }))
    const available = responses.flatMap(result => result.status === 'fulfilled' ? [result.value] : [])
    if (!available.length) throw Error('wger requests failed')
    const exercises = new Map<number, WgerExercise>()
    for (const exercise of available.flat()) {
      if (Number.isInteger(exercise.id)) exercises.set(exercise.id,exercise)
    }
    const results = [...exercises.values()].flatMap(exercise => {
      const primary = exercise.muscles?.some(muscle => ids?.includes(muscle.id))
      const secondary = exercise.muscles_secondary?.some(muscle => ids?.includes(muscle.id))
      const translation = exercise.translations?.find(item => item.language === 2 && item.name?.trim())
      if (!translation || (!query && !primary && !secondary)) return []
      const linkedLicense = exercise.license?.id === translation.license ? exercise.license : undefined
      return [{
        id:exercise.id, name:translation.name.trim(), description:translation.description_source?.trim() ?? '',
        equipment:exercise.equipment?.map(item => item.name).filter(Boolean).join(', ') ?? '',
        media:demonstration(exercise.videos, 'video') ?? demonstration(exercise.images, 'image'),
        primary:!!primary, author:translation.license_author || exercise.license_author || '',
        license:linkedLicense?.short_name || '',
        licenseUrl:linkedLicense?.url?.startsWith('https://') ? linkedLicense.url : translation.license ? 'https://wger.de/api/v2/license/' + translation.license + '/' : '',
      }]
    })
    return Response.json({results:results.sort((a,b) => Number(b.primary)-Number(a.primary)),supported:true})
  } catch {
    return Response.json({error:'wger exercises are temporarily unavailable'},{status:502})
  }
}




