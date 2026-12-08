import {z} from 'zod'
import type {CatalogEntry} from './catalog'
import {muscles} from './learning'
import type {PatternId} from './patternOverrides'
import {trainingProfile} from './training-profile'

export const planConfig={maxCandidates:130,maxSets:6,maxRest:360,minRest:15,maxWeeklySets:18,maxWeekday:6,maxExercises:10,maxHold:180,minHold:5} as const
const c=planConfig

export const plannerInput=trainingProfile.extend({preferences:z.string().trim().max(400).default('')})
export type PlannerInput=z.infer<typeof plannerInput>
export const planOutput=z.object({
  title:z.string().min(1).max(100),
  days:z.array(z.object({
    weekday:z.number().int().min(0).max(c.maxWeekday),focus:z.string().min(1).max(80),
    notes:z.string().max(300).nullable(),
    exercises:z.array(z.object({
      key:z.string().min(1).max(130),sets:z.number().int().min(1).max(c.maxSets),
      reps:z.string().regex(/^\d{1,2}(?:-\d{1,2})?$/).nullable(),
      holdSeconds:z.number().int().min(c.minHold).max(c.maxHold).nullable(),
      restSeconds:z.number().int().min(c.minRest).max(c.maxRest),
    })).min(1).max(c.maxExercises),
  })).min(1).max(7),
})
type ModelPlan=z.infer<typeof planOutput>
export type PlanV2={
  title:string;deloadNote:string;
  days:(Omit<ModelPlan['days'][number],'exercises'> & {exercises:(ModelPlan['days'][number]['exercises'][number] & {name:string})[]})[]
}
export type LegacyPlan={title:string;days:{name:string;exercises:{name:string;sets:number;target:string}[]}[]}

const conflicts:readonly [RegExp,readonly PatternId[]][]=[
  [/\b(knee|knees|ankle|ankles|foot|feet)\b/i,['squat','lunge','calfRaise','holdCarry']],
  [/\b(hip|hips|back|spine|lumbar)\b/i,['hinge','squat','lunge','bridge','holdCarry','coreDynamic','holdPlank']],
  [/\b(shoulder|shoulders|elbow|elbows|wrist|wrists|arm|arms)\b/i,['horizontalPush','verticalPush','horizontalPull','verticalPull','elbowFlexion','elbowExtension','lateralRaise','shrug','holdCarry','holdPlank']],
]

export function candidateExercises(catalog:readonly CatalogEntry[],input:PlannerInput) {
  const concerns=conflicts.filter(([pattern])=>pattern.test(input.injuries))
  if (input.injuries && !concerns.length) return []
  const excluded=new Set(concerns.flatMap(([,patterns])=>patterns))
  const available=new Set([...input.equipment,'bodyweight'])
  const weak=new Set(input.weak_points.map(point=>point.toLowerCase()))
  const ranks={beginner:1,intermediate:2,advanced:3,unspecified:1}
  const level=ranks[input.level.toLowerCase() as keyof typeof ranks]
  const score=(entry:CatalogEntry)=>Number(entry.pattern!==null)+entry.muscles.primary.filter(key=>weak.has(key.toLowerCase())||weak.has(muscles[key].toLowerCase())).length*3
  return catalog.filter(entry=>
    ranks[entry.level]<=level &&
    (available.has('gym')||entry.equipment.every(tag=>available.has(tag))) &&
    (!input.injuries || (!!entry.pattern&&!excluded.has(entry.pattern))))
    .sort((a,b)=>score(b)-score(a)).slice(0,c.maxCandidates)
}

export const isHold=(pattern:PatternId|null)=>pattern==='holdPlank'||pattern==='holdCarry'

export function validatePlan(value:unknown,candidates:readonly CatalogEntry[],days:number):PlanV2|null {
  const parsed=planOutput.safeParse(value)
  if (!parsed.success || parsed.data.days.length!==days) return null
  const names=new Map(candidates.map(entry=>[entry.key,entry]))
  const weekdays=new Set<number>()
  const volume=new Map<string,number>()
  const result:PlanV2={title:parsed.data.title,days:[],deloadNote:'After four to six weeks, reassess recovery and consider a lighter week if needed.'}
  for (const day of parsed.data.days) {
    if (weekdays.has(day.weekday)) return null
    weekdays.add(day.weekday)
    const used=new Set<string>()
    const exercises:PlanV2['days'][number]['exercises']=[]
    for (const item of day.exercises) {
      const entry=names.get(item.key)
      if(!entry||used.has(item.key)) return null
      used.add(item.key)
      const hold=isHold(entry.pattern)
      if (hold ? item.reps!==null||item.holdSeconds===null : item.reps===null||item.holdSeconds!==null) return null
      if (item.reps) {
        const [low,high=low]=item.reps.split('-').map(Number)
        if(low<1||high<low) return null
      }
      for (const muscle of entry.muscles.primary) {
        const total=(volume.get(muscle)??0)+item.sets
        if (total>c.maxWeeklySets) return null
        volume.set(muscle,total)
      }
      exercises.push({...item,name:entry.name})
    }
    result.days.push({...day,exercises})
  }
  return result
}

