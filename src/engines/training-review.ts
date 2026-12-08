import {adherence,localDateKey,parseLocalDate,plusDays,streaks,trainedDates,weekStart,weeklyVolume,weightTrend,type FormRecord,type Schedule,type TrainingSession,type TrainingSet} from './stats'

export const reviewConfig={windowWeeks:5,compareWeeks:2,volumeRise:.08,formDrop:5,badgeSessions:10,streakWeeks:2} as const
type Week={volume:number;form:number|null;missed:number}
const avg=(values:readonly number[])=>values.length?values.reduce((total,item)=>total+item,0)/values.length:null

export function shouldDeload(weeks:readonly Week[]) {
  const c=reviewConfig
  if(weeks.length<c.windowWeeks) return false
  const window=weeks.slice(-c.windowWeeks)
  const early=window.slice(0,c.compareWeeks),late=window.slice(-c.compareWeeks)
  const priorVolume=avg(early.map(week=>week.volume))??0
  const recentVolume=avg(late.map(week=>week.volume))??0
  if(priorVolume<=0||recentVolume<priorVolume*(1+c.volumeRise)) return false
  const before=avg(early.flatMap(week=>week.form===null?[]:[week.form]))
  const after=avg(late.flatMap(week=>week.form===null?[]:[week.form]))
  const missed=late.reduce((total,week)=>total+week.missed,0)
  return missed>0 || (before!==null&&after!==null&&before-after>=c.formDrop)
}

export function reviewMetrics(sessions:readonly TrainingSession[],sets:readonly TrainingSet[],form:readonly FormRecord[],schedule:Schedule|null,now:Date) {
  const start=weekStart(now)
  const week=localDateKey(start)
  const today=localDateKey(now)
  const trained=trainedDates(sessions)
  const inWeek=(date:string)=>{const key=localDateKey(new Date(date));return key>=week&&key<=today}
  const completed=sessions.filter(item=>item.ended_at&&inWeek(item.started_at))
  const ids=new Set(completed.map(item=>item.id))
  const logs=sets.filter(item=>ids.has(item.session_id)&&(item.reps!==null||item.hold_seconds!==null))
  const attendance=adherence(start,plusDays(start,6),schedule,trained,now)
  const camera=form.filter(item=>inWeek(item.created_at)&&item.form_score!==null)
  const volume=weeklyVolume(sets,sessions,now,reviewConfig.windowWeeks+1)
  const completeWeeks=volume.slice(0,-1).map(item=>{
    const first=parseLocalDate(item.label),last=plusDays(first,6)
    const end=localDateKey(last)
    const samples=form.filter(row=>{
      const date=localDateKey(new Date(row.created_at))
      return date>=item.label&&date<=end&&row.form_score!==null
    })
    const attendance=adherence(first,last,schedule,trained,now)
    return {volume:item.value,form:avg(samples.map(row=>row.form_score!)),missed:attendance.total-attendance.hit}
  })
  return {week,sessions:completed.length,sets:logs.length,volume:volume.at(-1)?.value??0,completedPlanned:attendance.hit,planned:attendance.total,
    averageForm:avg(camera.map(item=>item.form_score!)),cleanCameraSets:camera.filter(item=>item.form_score===100).length,deload:shouldDeload(completeWeeks)}
}

export function trainingBadges(sessions:readonly TrainingSession[],sets:readonly TrainingSet[],form:readonly FormRecord[],schedule:Schedule|null,now:Date) {
  const completed=sessions.filter(item=>item.ended_at).length
  const streak=streaks(schedule,trainedDates(sessions),now).best
  const keys=[...new Set(sets.map(item=>item.exercise_key))]
  return [
    {label:'First session',earned:completed>0},
    {label:'10 sessions',earned:completed>=reviewConfig.badgeSessions},
    {label:'2-week streak',earned:!!schedule?.weekdays.length&&streak>=schedule.weekdays.length*reviewConfig.streakWeeks},
    {label:'First personal record',earned:keys.some(key=>weightTrend(sets,key).some(item=>item.record))},
    {label:'First clean-form set',earned:form.some(item=>item.form_score===100&&(item.reps>0||(item.hold_seconds??0)>0))},
  ]
}

export function plannedToday(schedule:Schedule|null,sessions:readonly TrainingSession[],now:Date) {
  const date=localDateKey(now)
  return !!schedule&&date>=schedule.since&&schedule.weekdays.includes(now.getDay())&&!trainedDates(sessions).has(date)
}

