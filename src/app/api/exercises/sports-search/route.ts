import {sportsResults,sportsSources,sportsTopics,type SportsTopic} from '../../../../engines/sports-search'

export async function GET(request:Request) {
  const topic=new URL(request.url).searchParams.get('topic')
  if(!topic||!Object.hasOwn(sportsTopics,topic)) return Response.json({error:'Choose a sports topic.'},{status:400})
  const key=process.env.SERPAPI_API_KEY?.trim()
  if(!key) return Response.json({error:'Sports search is awaiting setup.'},{status:503})
  const sites=Object.keys(sportsSources).map(domain=>'site:'+domain).join(' OR ')
  const url=new URL('https://serpapi.com/search.json')
  url.search=new URLSearchParams({
    api_key:key,engine:'google',q:sportsTopics[topic as SportsTopic]+' ('+sites+')',hl:'en',gl:'us',num:'10',
  }).toString()
  try{
    // Finite choices and a shared cache keep upstream searches bounded.
    const response=await fetch(url,{redirect:'error',next:{revalidate:86400},signal:AbortSignal.timeout(7000)})
    if(!response.ok) return Response.json({error:'Sports search is temporarily unavailable.'},{status:502})
    const data=await response.json()
    if(data.error) return Response.json({error:'Sports search is temporarily unavailable.'},{status:502})
    return Response.json({results:sportsResults(data.organic_results)},{headers:{'Cache-Control':'public, s-maxage=86400, stale-while-revalidate=86400'}})
  }catch{
    return Response.json({error:'Sports search is temporarily unavailable.'},{status:502})
  }
}

