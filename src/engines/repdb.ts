import type {Muscle} from './learning'

const origin = 'https://raw.githubusercontent.com/RepDB/exercise-dataset/main/'
type RepExercise = {
  id:string
  name_en:string
  equipment?:string
  primary_muscles?:string[]
  secondary_muscles?:string[]
  instructions_en?:string[]
  tips_en?:string[]
  images?:{flat?:{main?:string;start?:string;peak?:string}}
}

const groups:Record<Muscle,RegExp> = {
  chest:/pectoral/, shoulders:/deltoid|rotator/, biceps:/biceps-brachii|^biceps$|^brachialis$/,
  triceps:/triceps/, forearms:/forearm|brachioradialis|wrist/, abs:/abdominis|abdominals/,
  obliques:/oblique/, quads:/quadriceps|vastus|rectus-femoris/, calves:/calves|gastrocnemius|soleus/,
  traps:/trapezius|^traps$/, lats:/latissimus|^lats$/, lowerBack:/erector|lower-back/,
  glutes:/glut/, hamstrings:/hamstring|biceps-femoris|semitendinosus|semimembranosus/, adductors:/adductor|gracilis/,
}

let catalog:Promise<RepExercise[]>|undefined
export function repDB() {
  catalog ??= fetch(origin+'exercises.json').then(async response=>{
    if (!response.ok) throw Error('RepDB unavailable')
    const {exercises} = await response.json() as {exercises:RepExercise[]}
    return exercises
  }).catch(error=>{catalog=undefined;throw error})
  return catalog
}

export function repDBMuscle(group:Muscle, value:string) {
  return groups[group].test(value.toLowerCase().replaceAll('_','-').replaceAll(' ','-'))
}

export function repDBImage(path?:string) {
  const file=path?.match(/^images\/flat\/([\w-]{1,150}\.webp)$/)?.[1]
  if(file) return '/api/exercises/repdb-image?file='+file
}

export const normalizeExerciseName = (text:string) => text.toLowerCase().replace(/[^a-z0-9]/g,'')
