import {z} from 'zod'
import {lessons,muscles,type Muscle} from './learning'
import {repDBMuscle} from './repdb'
import {patternOverrides,type PatternId} from './patternOverrides'

export const equipmentTags = ['bodyweight','dumbbell','bench','cable','machine','barbell','gym'] as const
export const catalogLevels = ['beginner','intermediate','advanced','unspecified'] as const
export type EquipmentTag = typeof equipmentTags[number]
type Level = typeof catalogLevels[number]
export type CatalogEntry = {
  key:string;name:string;equipment:EquipmentTag[];equipmentLabel:string;level:Level;
  muscles:{primary:Muscle[];secondary:Muscle[]};steps:readonly string[];commonMistakes:readonly string[];
  safetyNote:string;narration:string;pattern:PatternId|null;
  source:{id:'coach'|'repdb';name:string;url:string;license:string;licenseUrl?:string};
}

const config = {name:100,step:450,maxSteps:12,query:100,revalidate:86400,timeout:5500} as const
const plain = (s:string,max=config.step as number)=>s.replace(/<[^>]*>/g,' ').replace(/[<>\u0000-\u001f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max)
const slug = (s:string)=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'')
const nameKey = (s:string)=>slug(s).replace(/^bodyweight-/,'').replaceAll('-','')

const patterns:readonly [RegExp,PatternId][] = [
  [/\b(planks?|hollow hold)\b/,'holdPlank'], [/\b(carry|carry walks?|farmer.s walks?|suitcase walks?)\b/,'holdCarry'],
  [/\b(lunges?|split squats?|step ups?)\b/,'lunge'], [/\b(hip thrusts?|glute bridges?|bridges?)\b/,'bridge'],
  [/\b(deadlifts?|good mornings?|hip hinges?|pull throughs?)\b/,'hinge'], [/\bsquats?\b/,'squat'],
  [/\b(calf raises?|heel raises?)\b/,'calfRaise'], [/\bshrugs?\b/,'shrug'],
  [/\b(lateral raises?|side raises?)\b/,'lateralRaise'], [/\b(overhead press|shoulder press|military press|arnold press|push press)\b/,'verticalPush'],
  [/\b(push ups?|press ups?|bench press|chest press|floor press)\b/,'horizontalPush'],
  [/\b(pull ups?|chin ups?|pull ?downs?)\b/,'verticalPull'],
  [/\brows?\b/,'horizontalPull'],
  [/\b(triceps extensions?|press ?downs?|push ?downs?|skull crushers?|triceps kickbacks?)\b/,'elbowExtension'],
  [/\bcurls?\b/,'elbowFlexion'], [/\b(dead bugs?|bird dogs?|crunch(?:es)?|sit ups?|reverse crunch(?:es)?)\b/,'coreDynamic'],
]

export function assignPattern(entry:Pick<CatalogEntry,'key'|'name'|'equipment'|'muscles'>):PatternId|null {
  if (Object.hasOwn(patternOverrides,entry.key)) return patternOverrides[entry.key] ?? null
  const words=slug(entry.name).replaceAll('-',' ')
  if (/\b(stretch|stretching|mobility|complex|combo|burpees?|rowing machine|upright rows?|leg curls?|hamstring curls?|wrist curls?|leg press|squat to press|to curl|curl and|clean and|snatch)\b/.test(words)) return null
  const found=patterns.find(([re])=>re.test(words))?.[1]
  if (found==='elbowFlexion' && entry.muscles.primary.includes('hamstrings')) return null
  if (found==='horizontalPull' && /\b(ergometer|cardio)\b/.test(words)) return null
  if (!found && /\bpress\b/.test(words) && entry.equipment.includes('bench') && entry.muscles.primary.includes('chest')) return 'horizontalPush'
  return found ?? null
}

function equipment(raw:string):EquipmentTag[] {
  const label=slug(raw)
  const tags:EquipmentTag[]=[]
  for(const tag of equipmentTags) if (label.includes(tag)) tags.push(tag)
  if (!tags.length) tags.push(!label || /^(none|body-weight|no-equipment)$/.test(label) ? 'bodyweight' : 'gym')
  return tags
}

const caution='Use a load and range you can control. Stop if you feel pain.'
const curatedMistakes:Partial<Record<PatternId,readonly string[]>>={
  squat:['Knees drifting inward','Heels rising from the floor','Dropping quickly into the bottom'],
  horizontalPush:['Elbows drifting far from the torso','Lowering more quickly than you can control','Losing a stable starting position'],
  hinge:['Turning the hinge into a squat','Letting the weights travel away from the legs','Rushing the return to standing'],
  elbowFlexion:['Swinging the torso','Moving the upper arms forward','Dropping the weight between reps'],
  holdPlank:['Letting the hips sink','Twisting away from the starting position','Holding your breath'],
  lunge:['Losing balance on the front foot','Letting the front knee drift inward','Dropping the back knee abruptly'],
}
const generalMistakes=['Rushing the movement','Using a range you cannot control','Losing your starting position']
const coachSource={id:'coach',name:'Spotter',url:'https://github.com/beanovacafe1-lgtm/COACH',license:'Original Spotter material'} as const
const repSource={id:'repdb',name:'Exercise data by RepDB (repdb.co)',url:'https://repdb.co/',license:'RepDB Free Tier License',licenseUrl:'https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md'} as const

function withPattern(entry:Omit<CatalogEntry,'pattern'>):CatalogEntry {
  return {...entry,pattern:assignPattern(entry)}
}

export const curatedCatalog=lessons.map(lesson=>{
  const [primary,...secondary]=lesson.targets
  const base=withPattern({
    key:'coach:'+slug(lesson.name),name:lesson.name,equipment:equipment(lesson.equipment),equipmentLabel:lesson.equipment,level:'beginner',
    muscles:{primary:[primary],secondary},steps:lesson.steps,commonMistakes:generalMistakes,safetyNote:caution,
    narration:'Set up for '+lesson.name.toLowerCase()+'. '+lesson.steps.join(' ')+' Move at a steady pace.',source:coachSource,
  })
  return {...base,commonMistakes:base.pattern ? curatedMistakes[base.pattern] ?? generalMistakes : generalMistakes}
})

const repEntry=z.object({
  id:z.string().regex(/^[a-z0-9-]{1,100}$/),name_en:z.string().max(500),
  difficulty:z.string().nullish(),equipment:z.string().nullish(),
  primary_muscles:z.array(z.string()).nullish(),secondary_muscles:z.array(z.string()).nullish(),
  instructions_en:z.array(z.string()).nullish(),tips_en:z.array(z.string()).nullish(),
})
const payloadSchema=z.object({exercises:z.array(z.unknown())})
const muscleKeys=Object.keys(muscles) as Muscle[]
const mapped=(list:string[])=>muscleKeys.filter(group=>list.some(value=>repDBMuscle(group,value)))
const lines=(items:string[])=>items.slice(0,config.maxSteps).map(item=>plain(item)).filter(Boolean)

export function normalizeRepDB(payload:unknown):CatalogEntry[] {
  const parsed=payloadSchema.safeParse(payload)
  if (!parsed.success) return []
  return parsed.data.exercises.flatMap(value=>{
    const validated=repEntry.safeParse(value)
    if (!validated.success) return []
    const item=validated.data
    const name=plain(item.name_en,config.name)
    if (!name) return []
    const primary=mapped(item.primary_muscles ?? [])
    const steps=lines(item.instructions_en ?? [])
    const rawEquipment=plain(item.equipment ?? '',config.name)
    const level=catalogLevels.find(option=>option===item.difficulty) ?? 'unspecified'
    return [withPattern({
      key:'repdb:'+item.id,name,equipment:equipment(rawEquipment),equipmentLabel:rawEquipment||'Bodyweight',level,
      muscles:{primary,secondary:mapped(item.secondary_muscles ?? []).filter(m=>!primary.includes(m))},
      steps,commonMistakes:[],safetyNote:caution,
      narration:steps.map((step,index)=>'Step '+(index+1)+'. '+step).join(' '),source:repSource,
    })]
  })
}

// Source adapters run in priority order. Curated records win exact-name matches.
export function createCatalog(...sources:readonly CatalogEntry[][]) {
  const seenKeys=new Set<string>()
  const seenNames=new Set<string>()
  return [curatedCatalog,...sources].flat().filter(entry=>{
    const name=nameKey(entry.name)
    if (seenKeys.has(entry.key)||seenNames.has(name)) return false
    seenKeys.add(entry.key)
    seenNames.add(name)
    return true
  })
}

export type CatalogFilter = {muscle?:Muscle;equipment?:EquipmentTag;pattern?:PatternId|'limited';level?:Level;q?:string}
export function filterCatalog(entries:readonly CatalogEntry[],filters:CatalogFilter) {
  const query=plain(filters.q ?? '',config.query).toLowerCase()
  return entries.filter(entry=>
    (!filters.muscle||entry.muscles.primary.includes(filters.muscle)||entry.muscles.secondary.includes(filters.muscle)) &&
    (!filters.equipment||entry.equipment.includes(filters.equipment)) &&
    (!filters.level||entry.level===filters.level) &&
    (!filters.pattern||(filters.pattern==='limited'?entry.pattern===null:entry.pattern===filters.pattern)) &&
    (!query||[entry.name,entry.equipmentLabel,...entry.muscles.primary.map(key=>muscles[key])].some(value=>value.toLowerCase().includes(query))))
}

// The checked-in curated entries are the offline snapshot. RepDB's license restricts republishing its dataset as a repository.
export async function loadCatalog() {
  try {
    const response=await fetch('https://raw.githubusercontent.com/RepDB/exercise-dataset/main/exercises.json',{
      next:{revalidate:config.revalidate},signal:AbortSignal.timeout(config.timeout),
    })
    if (!response.ok) return createCatalog()
    return createCatalog(normalizeRepDB(await response.json()))
  } catch {
    return createCatalog()
  }
}

