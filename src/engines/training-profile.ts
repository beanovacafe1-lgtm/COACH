import {z} from 'zod'
import {equipmentTags} from './catalog'

export const trainingLimits={minDays:1,maxDays:7,minMinutes:15,maxMinutes:120,maxInjury:400,maxWeakPoints:10,maxWeakPoint:80} as const
export const goals=['Strength','Build muscle','General fitness'] as const
export const levels=['Beginner','Intermediate','Advanced'] as const
const t=trainingLimits

export const trainingProfile=z.object({
  goal:z.enum(goals),
  level:z.enum(levels),
  days_per_week:z.number().int().min(t.minDays).max(t.maxDays),
  session_minutes:z.number().int().min(t.minMinutes).max(t.maxMinutes),
  equipment:z.array(z.enum(equipmentTags)).min(1).max(equipmentTags.length),
  injuries:z.string().trim().max(t.maxInjury),
  weak_points:z.array(z.string().trim().min(1).max(t.maxWeakPoint)).max(t.maxWeakPoints),
})
export type TrainingProfile=z.infer<typeof trainingProfile>
export const initialTrainingProfile:TrainingProfile={
  goal:'General fitness',level:'Beginner',days_per_week:3,session_minutes:45,equipment:['bodyweight'],injuries:'',weak_points:[],
}

export function splitWeakPoints(selected:string[],text:string) {
  const points=new Map<string,string>()
  for(const value of [...selected,...text.split(/[\n,]/)]) {
    const point=value.trim()
    if (point && !points.has(point.toLowerCase())) points.set(point.toLowerCase(),point)
  }
  return [...points.values()]
}

