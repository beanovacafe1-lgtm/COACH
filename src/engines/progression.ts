export const progressionConfig={minimumForm:70,increaseRatio:.025,incrementKg:.25} as const
type SetResult={reps:number|null;form_score:number|null;pain_flag?:boolean}

export function nextWeight(weight:number|null,topReps:number,sets:readonly SetResult[],plannedSets:number) {
  const c=progressionConfig
  if (sets.some(set=>set.pain_flag)) return {kind:'hold',weight,message:'Stop if you feel pain. Review this exercise before increasing the load.'} as const
  if (sets.some(set=>set.form_score!==null && set.form_score<c.minimumForm)) return {kind:'technique',weight,message:'Hold the weight and focus on technique.'} as const
  if (weight===null||weight<=0||sets.length<plannedSets||!sets.every(set=>(set.reps??0)>=topReps && (set.form_score??0)>=c.minimumForm)) {
    return {kind:'hold',weight,message:'Keep the current weight for the next session.'} as const
  }
  const step=Math.max(c.incrementKg,Math.round(weight*c.increaseRatio/c.incrementKg)*c.incrementKg)
  return {kind:'increase',weight:weight+step,message:'Consider a small increase next time.'} as const
}

export function nextPlannedDay(weekdays:readonly number[],today:number) {
  return [...weekdays].sort((a,b)=>(a-today+7)%7-(b-today+7)%7)[0]
}

