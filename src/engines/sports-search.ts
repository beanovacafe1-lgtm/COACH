export const sportsSources={
  'nasm.org':'NASM',
  'acefitness.org':'ACE',
  'nsca.com':'NSCA',
  'acsm.org':'ACSM',
} as const

export const sportsTopics={
  squat:'Squat technique',
  hinge:'Hip hinge and deadlift technique',
  press:'Push-up and bench press technique',
  pull:'Row and pull-up technique',
  lunge:'Lunge technique',
  progression:'Strength training progression',
  recovery:'Resistance training rest and recovery',
} as const

export type SportsTopic=keyof typeof sportsTopics
export type SportsResult={title:string;url:string;source:typeof sportsSources[keyof typeof sportsSources]}

export function sportsResults(input:unknown):SportsResult[] {
  if(!Array.isArray(input)) return []
  const seen=new Set<string>()
  const results:SportsResult[]=[]
  for(const item of input){
    if(!item||typeof item.link!=='string'||typeof item.title!=='string') continue
    let url:URL
    try {url=new URL(item.link)} catch {continue}
    if(url.protocol!=='https:'||url.username||url.password||url.port) continue
    const domain=(Object.keys(sportsSources) as (keyof typeof sportsSources)[])
      .find(host=>url.hostname===host||url.hostname.endsWith('.'+host))
    if(!domain) continue
    url.hash=''
    const title=item.title.replace(/<[^>]*>/g,' ').replace(/[<>]/g,'').trim().slice(0,160)
    if(!title||seen.has(url.href)) continue
    seen.add(url.href)
    results.push({title,url:url.href,source:sportsSources[domain]})
    if(results.length===8) break
  }
  return results
}

