const normalize = (name:string) => name.toLowerCase().replace(/[^a-z0-9]/g,'')
const aliases:Record<string,string[]> = {
  squat:['bodyweight squat','bodyweight full squat','air squat'],
  bodyweightsquat:['bodyweight full squat','air squat'],
  bicepscurl:['dumbbell alternate biceps curl'],
}

type Entry = {name?:string;gifUrl?:string;instructions?:string[]}

export async function GET(request: Request) {
  const name = new URL(request.url).searchParams.get('name')?.trim()
  if (!name || name.length < 2 || name.length > 80) return Response.json({exercise:null},{status:400})
  const selfHosted = process.env.EXERCISEDB_BASE_URL
  if (!selfHosted && process.env.EXERCISEDB_NONCOMMERCIAL !== 'true') return Response.json({exercise:null})
  const origin = URL.parse(selfHosted ?? 'https://oss.exercisedb.dev')
  if (origin?.protocol !== 'https:' || origin.username || origin.password) return Response.json({exercise:null},{status:503})
  try {
    const url = new URL('/api/v1/exercises/search',origin)
    const candidates = [name,...aliases[normalize(name)] ?? []].map(normalize)
    url.searchParams.set('search',normalize(name)==='bicepscurl' ? aliases.bicepscurl[0] : name)
    url.searchParams.set('limit','10')
    const response = await fetch(url,{next:{revalidate:86400},redirect:'error',signal:AbortSignal.timeout(3500)})
    if (!response.ok) return Response.json({exercise:null},{status:502})
    const {data} = await response.json() as {data:Entry[]}
    const exercise = candidates.map(candidate=>data.find(item=>item.name && normalize(item.name)===candidate)).find(Boolean)
    const mediaOrigin = selfHosted ? origin.origin : 'https://static.exercisedb.dev'
    const gif = URL.parse(exercise?.gifUrl ?? '',mediaOrigin)
    if (!exercise || gif?.origin !== mediaOrigin || gif.username || gif.password || !/\.gif$/i.test(gif.pathname)) return Response.json({exercise:null})
    const steps = exercise.instructions?.filter(step=>typeof step==='string').map(step=>step.replace(/^Step:\s*\d+\s*/i,'')) ?? []
    return Response.json({exercise:{image:gif.href,steps}})
  } catch {
    return Response.json({exercise:null},{status:502})
  }
}


