import type {FormSummary} from './form-summary'

export type TrainingSession={id:string;started_at:string;ended_at:string|null;day_index:number;plan_id:string|null}
export type TrainingSet={id:string;session_id:string;exercise_key:string;weight:number|null;reps:number|null;hold_seconds:number|null;form_score:number|null;pain_flag:boolean;created_at:string}
export type FormRecord=FormSummary & {id:string;created_at:string;session_id:string|null}
export type Schedule={weekdays:readonly number[];since:string}
export const statsConfig={weekDays:7,chartPoints:16,volumeWeeks:8} as const
export const weekdayNames=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']

const pad=(value:number)=>String(value).padStart(2,'0')
export const localDateKey=(date:Date)=>date.getFullYear()+'-'+pad(date.getMonth()+1)+'-'+pad(date.getDate())
export const parseLocalDate=(key:string)=>{
  const [year,month,day]=key.split('-').map(Number)
  return new Date(year,month-1,day,12)
}
export function plusDays(date:Date,count:number) {
  const next=new Date(date)
  next.setDate(next.getDate()+count)
  return next
}
export function weekStart(date:Date) {
  return plusDays(parseLocalDate(localDateKey(date)),-(date.getDay()+6)%statsConfig.weekDays)
}
export function trainedDates(sessions:readonly TrainingSession[]) {
  return new Set(sessions.filter(item=>item.ended_at).map(item=>localDateKey(new Date(item.started_at))))
}

function planned(day:Date,schedule:Schedule|null) {
  return !!schedule && localDateKey(day)>=schedule.since && schedule.weekdays.includes(day.getDay())
}

export function adherence(start:Date,end:Date,schedule:Schedule|null,trained:Set<string>,now:Date) {
  let hit=0,total=0
  const last=Math.min(end.getTime(),parseLocalDate(localDateKey(now)).getTime())
  for(let day=start;day.getTime()<=last;day=plusDays(day,1)) {
    if(!planned(day,schedule)) continue
    total++
    if(trained.has(localDateKey(day))) hit++
  }
  return {hit,total,percent:total?Math.round(hit/total*100):null}
}

export function monthlyCalendar(month:Date,schedule:Schedule|null,trained:Set<string>,now:Date) {
  const first=new Date(month.getFullYear(),month.getMonth(),1,12)
  const length=new Date(month.getFullYear(),month.getMonth()+1,0).getDate()
  const offset=(first.getDay()+6)%statsConfig.weekDays
  const today=localDateKey(now)
  return {offset,days:Array.from({length},(_,i)=>{
    const date=plusDays(first,i)
    const key=localDateKey(date)
    const status=trained.has(key)?'trained':planned(date,schedule)?key<today?'missed':'planned':'rest'
    return {date,key,status}
  })}
}

export function streaks(schedule:Schedule|null,trained:Set<string>,now:Date) {
  if(!schedule?.weekdays.length) return {current:0,best:0}
  const today=localDateKey(now)
  let current=0,best=0
  for(let day=parseLocalDate(schedule.since);localDateKey(day)<=today;day=plusDays(day,1)) {
    const key=localDateKey(day)
    if(!planned(day,schedule)) continue
    if(trained.has(key)) {current++;best=Math.max(best,current)}
    else if(key<today) current=0
  }
  return {current,best}
}

export function sessionsByWeekday(sessions:readonly TrainingSession[]) {
  const counts=weekdayNames.map(()=>0)
  for(const session of sessions) if(session.ended_at) counts[new Date(session.started_at).getDay()]++
  return counts
}

export const setVolume=(set:TrainingSet)=>Number(set.weight??0)*(set.reps??0)
export function weeklyVolume(sets:readonly TrainingSet[],sessions:readonly TrainingSession[],now:Date,weeks:number=statsConfig.volumeWeeks) {
  const totals=new Map<string,number>()
  const dates=new Map(sessions.filter(item=>item.ended_at).map(item=>[item.id,item.started_at]))
  for(const set of sets){
    const date=dates.get(set.session_id)
    if(!date) continue
    const week=localDateKey(weekStart(new Date(date)))
    totals.set(week,(totals.get(week)??0)+setVolume(set))
  }
  return Array.from({length:weeks},(_,i)=>{
    const key=localDateKey(plusDays(weekStart(now),(i-weeks+1)*statsConfig.weekDays))
    return {label:key,value:totals.get(key)??0}
  })
}

export type TrendPoint={label:string;value:number;record?:boolean}
const chronological=<T extends {created_at:string}>(records:readonly T[])=>[...records].sort((a,b)=>a.created_at.localeCompare(b.created_at))

export function weightTrend(sets:readonly TrainingSet[],key:string):TrendPoint[] {
  let record=-Infinity
  const results:TrendPoint[]=[]
  for(const set of chronological(sets)){
    if(set.exercise_key!==key||set.weight===null||set.reps===null) continue
    const value=Number(set.weight)
    const pr=value>0&&value>record
    results.push({label:localDateKey(new Date(set.created_at)),value,record:pr})
    record=Math.max(record,value)
  }
  return results
}

export function cameraTrend(sessions:readonly FormRecord[],key:string,metric:'form_score'|'best_hold_seconds'):TrendPoint[] {
  return chronological(sessions).flatMap(item=>{
    const value=item[metric]
    return item.exercise_key===key&&value!==null?[{label:localDateKey(new Date(item.created_at)),value}]:[]
  })
}

