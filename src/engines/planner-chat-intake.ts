import {equipmentTags} from './catalog'
import type {PlannerInput} from './planner'
import {goals,levels,trainingLimits} from './training-profile'

export type ChatSettings=Omit<PlannerInput,'injuries'|'weak_points'>
export type ChatPreferences=Partial<ChatSettings>

const goalAliases:Record<string,ChatSettings['goal']>={
  'building muscle':'Build muscle','قوة':'Strength','القوة':'Strength',
  'بناء عضل':'Build muscle','لياقة':'General fitness',
}

export function nextIntake(preferences:ChatPreferences) {
  const {goal,level,days_per_week,session_minutes,equipment}=preferences
  if(!goal) return {field:'goal',reply:'What is your main goal: strength, building muscle, or general fitness?'} as const
  if(!days_per_week) return {field:'days_per_week',reply:'How many days per week can you train?'} as const
  if(!session_minutes) return {field:'session_minutes',reply:'How many minutes do you have per session? Choose between 15 and 120.'} as const
  if(!level) return {field:'level',reply:'What is your training experience: beginner, intermediate, or advanced?'} as const
  if(!equipment?.length) return {field:'equipment',reply:'What equipment do you have? For example, dumbbells, a barbell, a gym, or bodyweight only.'} as const
  return {
    field:null,
    reply:`Ready to draft a ${days_per_week}-day ${goal.toLowerCase()} plan with ${session_minutes}-minute sessions for your ${level.toLowerCase()} level. Equipment: ${equipment.join(', ')}.`,
    settings:{goal,level,days_per_week,session_minutes,equipment,preferences:preferences.preferences??''},
  } as const
}

export function quickPreference(content:string,current:ChatPreferences):ChatPreferences|null {
  const answer=content.toLowerCase().trim().replace(/[.!؟]+$/,'')
  const goal=goals.find(option=>option.toLowerCase()===answer)
    ?? (Object.hasOwn(goalAliases,answer) ? goalAliases[answer] : undefined)
  if(goal) return {...current,goal}
  const level=levels.find(option=>option.toLowerCase()===answer)
  if(level) return {...current,level}

  const equipmentAnswer=answer.replace(/^available equipment:\s*/,'')
  if(['no equipment','bodyweight only','بدون معدات'].includes(equipmentAnswer)) return {...current,equipment:['bodyweight']}
  const equipment=equipmentAnswer==='نادي' ? 'gym'
    : equipmentTags.find(option=>option===equipmentAnswer||option+'s'===equipmentAnswer)
  if(equipment) return {...current,equipment:[...new Set([...(current.equipment??[]),equipment])]}

  const numeric=answer.replace(/[٠-٩]/g,digit=>String(digit.charCodeAt(0)-0x660))
  const days=numeric.match(/^(\d+)(?: days?(?: per week)?)?$/)
  const minutes=numeric.match(/^(\d+)(?: minutes?(?: per session)?| min)?$/)
  const field=nextIntake(current).field
  if(days&&(field==='days_per_week'||numeric.includes(' day'))) {
    const value=Number(days[1])
    if(value>=trainingLimits.minDays&&value<=trainingLimits.maxDays) return {...current,days_per_week:value}
  }
  if(minutes&&(field==='session_minutes'||numeric.includes(' min'))) {
    const value=Number(minutes[1])
    if(value>=trainingLimits.minMinutes&&value<=trainingLimits.maxMinutes) return {...current,session_minutes:value}
  }
  return null
}
