const origin = 'https://api.musclewiki.com'
const streamPath = /^\/stream\/videos\/(?:branded|unbranded)\/[A-Za-z0-9_./% \-]+\.mp4$/i
const normalized = (name:string) => name.toLowerCase().replace(/[^a-z0-9]/g,'')
const aliases:Record<string,string> = {squat:'Bodyweight Squat',pushup:'Push Up',bicepscurl:'Dumbbell Curl'}

function videoPaths(value:unknown):string[] {
  if (typeof value === 'string') {
    const url = URL.parse(value,origin)
    return url?.origin === origin && streamPath.test(url.pathname) && !url.pathname.includes('%2f') ? [url.pathname] : []
  }
  if (!value || typeof value !== 'object') return []
  return Object.values(value).flatMap(videoPaths)
}

export async function GET(request:Request) {
  const key = process.env.MUSCLEWIKI_API_KEY
  if (!key) return Response.json({exercise:null})
  const params = new URL(request.url).searchParams
  const path = params.get('video')
  try {
    if (path) {
      const url = URL.parse(path,origin)
      if (!url || url.origin !== origin || !streamPath.test(url.pathname) || url.search || url.hash || /%2f|%5c/i.test(url.pathname)) {
        return new Response(null,{status:400})
      }
      const headers = new Headers({'X-API-Key':key})
      const range = request.headers.get('range')
      if (range && /^bytes=\d*-\d*$/.test(range)) headers.set('range',range)
      const media = await fetch(url,{headers,redirect:'error',cache:'no-store',signal:request.signal})
      if (!media.ok && media.status !== 416) return new Response(null,{status:502})
      return new Response(media.body,{status:media.status,headers:media.headers})
    }

    const name = params.get('name')?.trim() ?? ''
    if (name.length < 2 || name.length > 100) return Response.json({exercise:null},{status:400})
    const lookup = aliases[normalized(name)] ?? name
    const url = new URL('/exercises',origin)
    url.search = new URLSearchParams({search:lookup,limit:'10',offset:'0',lang:'en-us'}).toString()
    const response = await fetch(url,{headers:{'X-API-Key':key,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500)})
    if (!response.ok) return Response.json({exercise:null,providerStatus:response.status},{status:502})
    const data = await response.json()
    const items = Array.isArray(data) ? data : data.results ?? data.exercises ?? data.data ?? []
    const match = items.find((item:{name?:string})=>typeof item.name === 'string' && normalized(item.name)===normalized(lookup))
    if (!Number.isSafeInteger(match?.id) || match.id < 1) return Response.json({exercise:null})
    const detail = await fetch(new URL('/exercises/'+match.id+'?lang=en-us',origin),{
      headers:{'X-API-Key':key,Accept:'application/json'},redirect:'error',cache:'no-store',signal:AbortSignal.timeout(4500),
    })
    if (!detail.ok) return Response.json({exercise:null,providerStatus:detail.status},{status:502})
    const record = await detail.json()
    const videos = videoPaths(record.videos ?? record.exercise?.videos ?? record.data?.videos)
    const video = videos.find(item=>/side/i.test(item)) ?? videos[0]
    return Response.json({exercise:video ? {video:'/api/exercises/musclewiki?video='+encodeURIComponent(video)} : null})
  } catch {
    return path ? new Response(null,{status:502}) : Response.json({exercise:null},{status:502})
  }
}

