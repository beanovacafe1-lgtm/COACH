const sources = [
  'https://raw.githubusercontent.com/Charleeh/ecorche/320805e06aee51e2e6f6b22533eb2a59d43f2d4d/model/ecorche.meshopt.glb',
  'https://cdn.jsdelivr.net/gh/Charleeh/ecorche@320805e06aee51e2e6f6b22533eb2a59d43f2d4d/model/ecorche.meshopt.glb',
]
export const runtime = 'nodejs'

export async function GET(_request: Request, context: {params: Promise<{asset:string}>}) {
  const {asset} = await context.params
  if (asset !== 'ecorche.glb') return new Response(null,{status:404})
  for (const source of sources) {
    try {
      const upstream = await fetch(source,{signal:AbortSignal.timeout(20000),cache:'no-store'})
      if (!upstream.ok || !upstream.body || upstream.headers.get('content-type')?.includes('text/html')) {
        await upstream.body?.cancel()
        continue
      }
      return new Response(upstream.body,{headers:{
        'Content-Type':'model/gltf-binary',
        'Cache-Control':'public, max-age=86400, s-maxage=604800',
        'X-Content-Type-Options':'nosniff',
      }})
    } catch {
      // Continue to the pinned mirror if the first host is unavailable.
    }
  }
  return Response.json({error:'Anatomy model unavailable'},{status:502})
}


