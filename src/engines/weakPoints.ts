import type {CatalogEntry} from './catalog'
import {muscles,type Muscle} from './learning'
import {localDateKey,setVolume,weekStart,type FormRecord,type TrainingSession,type TrainingSet} from './stats'

export const weakConfig={secondaryCredit:.5,recentSessions:5,repeatedIssue:3} as const
export type MuscleWeek={sets:number;volume:number;lastDate:string|null;neglected:boolean}
export type WeakPoint={id:string;label:string;kind:'reported'|'neglected'|'form';pattern?:string;check?:string}
const groups=Object.keys(muscles) as Muscle[]

export function muscleProgress(catalog:readonly CatalogEntry[],sets:readonly TrainingSet[],sessions:readonly TrainingSession[],now:Date) {
  const byExercise=new Map(catalog.map(item=>[item.key,item]))
  const completed=new Map(sessions.filter(item=>item.ended_at).map(item=>[item.id,localDateKey(new Date(item.started_at))]))
  const start=localDateKey(weekStart(now)),end=localDateKey(now)
  const result=Object.fromEntries(groups.map(key=>[key,{sets:0,volume:0,lastDate:null,neglected:false}])) as Record<Muscle,MuscleWeek>
  let knownWeekSets=0
  for(const set of sets){
    const date=completed.get(set.session_id)
    const exercise=byExercise.get(set.exercise_key)
    if(!date||!exercise||(set.reps===null&&set.hold_seconds===null)) continue
    const current=date>=start&&date<=end
    if(current) knownWeekSets++
    for(const [targets,credit] of [[exercise.muscles.primary,1],[exercise.muscles.secondary,weakConfig.secondaryCredit]] as const){
      for(const muscle of targets){
        const value=result[muscle]
        if(!value.lastDate||date>value.lastDate) value.lastDate=date
        if(current){value.sets+=credit;value.volume+=setVolume(set)*credit}
      }
    }
  }
  for(const key of groups) result[key].neglected=!!knownWeekSets&&result[key].sets===0
  return result
}

export function weakPoints(reported:readonly string[],muscleWeek:Record<Muscle,MuscleWeek>,form:readonly FormRecord[]):WeakPoint[] {
  const result:WeakPoint[]=[]
  const added=new Set<string>()
  for(const point of reported){
    const key=point.trim().toLowerCase()
    if(key&&!added.has(key)){added.add(key);result.push({id:'reported:'+key,label:point.trim(),kind:'reported'})}
  }
  for(const group of groups){
    const name=muscles[group]
    if(muscleWeek[group].neglected&&!added.has(name.toLowerCase())) result.push({id:'muscle:'+group,label:name,kind:'neglected'})
  }
  const patterns=new Map<string,Map<string,Set<string>>>()
  for(const session of [...form].sort((a,b)=>b.created_at.localeCompare(a.created_at))){
    if(session.analysis_level==='limited') continue
    const pattern=patterns.get(session.pattern)??new Map<string,Set<string>>()
    patterns.set(session.pattern,pattern)
    const id=session.session_id??session.id
    if(!pattern.has(id)&&pattern.size>=weakConfig.recentSessions) continue
    const issues=pattern.get(id)??new Set<string>()
    pattern.set(id,issues)
    for(const [key,count] of Object.entries(session.mistakes)) if(count>0&&key.startsWith(session.pattern+'.')) issues.add(key)
  }
  for(const [pattern,sessions] of patterns){
    const totals=new Map<string,number>()
    for(const issues of sessions.values()) for(const issue of issues) totals.set(issue,(totals.get(issue)??0)+1)
    for(const [id,count] of totals) if(count>=weakConfig.repeatedIssue){
      const check=id.split('.')[1]
      result.push({id,kind:'form',pattern,check,label:pattern.replace(/([a-z])([A-Z])/g,'$1 $2')+' · '+check.replace(/([a-z])([A-Z])/g,'$1 $2')})
    }
  }
  return result
}

