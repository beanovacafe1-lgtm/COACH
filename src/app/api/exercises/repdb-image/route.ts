const directories=[
  'https://raw.githubusercontent.com/RepDB/exercise-dataset/main/images/flat/',
  'https://cdn.jsdelivr.net/gh/RepDB/exercise-dataset@main/images/flat/',
]

export async function GET(request:Request) {
  const file=new URL(request.url).searchParams.get('file')
  if(!file||!/^[-\w]{1,150}\.webp$/.test(file)) return new Response(null,{status:400})

  for(const directory of directories) {
    try {
      const upstream=await fetch(directory+file,{
        redirect:'error',
        next:{revalidate:86400},
        signal:AbortSignal.timeout(3500),
      })
      if(upstream.ok&&upstream.body&&upstream.headers.get('content-type')?.split(';')[0]==='image/webp') {
        return new Response(upstream.body,{headers:{
          'Content-Type':'image/webp',
          'Cache-Control':'public, max-age=3600, s-maxage=86400, stale-while-revalidate=86400',
          'X-Content-Type-Options':'nosniff',
        }})
      }
      await upstream.body?.cancel()
    } catch {
      // Try the mirror when the primary host is slow or unavailable.
    }
  }
  return new Response(null,{status:404})
}
