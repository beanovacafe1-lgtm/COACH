'use client'

import {useEffect,useState} from 'react'
import Link from 'next/link'
import {accountClient as db,useAccountSession} from '../../engines/account'
import type {CatalogEntry} from '../../engines/catalog'
import type {PlanV2} from '../../engines/planner'
import {adherence,cameraTrend,localDateKey,monthlyCalendar,parseLocalDate,plusDays,sessionsByWeekday,statsConfig,streaks,trainedDates,weekStart,weekdayNames,weeklyVolume,weightTrend,type FormRecord,type Schedule,type TrainingSession,type TrainingSet,type TrendPoint} from '../../engines/stats'
import TrainingHeader from '../training-header'
import TrainingMuscleMap from './muscle-map'
import WeeklyReview from './weekly-review'
import {reviewMetrics,trainingBadges} from '../../engines/training-review'
import WeakPointPanel,{useWeakPoints} from './weak-point-panel'

type Data={sessions:TrainingSession[];sets:TrainingSet[];form:FormRecord[];schedule:Schedule|null}
const charts={width:400,height:125,pad:15} as const

function Chart({title,points}:{title:string;points:TrendPoint[]}) {
  if(!points.length) return <section className="panel"><h2>{title}</h2><p>No data yet.</p></section>
  const data=points.slice(-statsConfig.chartPoints)
  const max=Math.max(1,...data.map(item=>item.value))
  const {width,height,pad}=charts
  const plotted=data.map((item,index)=>({...item,x:pad+index/(Math.max(1,data.length-1))*(width-2*pad),y:height-pad-item.value/max*(height-2*pad)}))
  return <section className="panel">
    <h2>{title}</h2>
    <svg className="progress-chart" viewBox={'0 0 '+width+' '+height} role="img" aria-label={title}>
      <path d={'M '+pad+' '+(height-pad)+' H '+(width-pad)} stroke="var(--line)"/>
      <polyline points={plotted.map(item=>item.x+','+item.y).join(' ')} fill="none" stroke="#526716" strokeWidth="3"/>
      {plotted.map((item,i)=><circle key={i} cx={item.x} cy={item.y} r={item.record?5:3} fill={item.record?'#984b21':'#526716'}><title>{item.label} · {item.value}{item.record?' · Personal record':''}</title></circle>)}
    </svg>
    <p>{data[0].label} to {data.at(-1)?.label} · Latest {data.at(-1)?.value}</p>
    {data.some(item=>item.record) && <small>Orange dots mark personal records.</small>}
  </section>
}

export default function ProgressPage() {
  const auth=useAccountSession()
  return <main className="account-page"><TrainingHeader active="progress"/>
    <section className="intro"><h1>Progress</h1><p>See what you trained and how your workouts are changing.</p></section>
    {auth ? <Progress key={auth.user.id}/> : <p><Link href="/account">Sign in</Link> to see your training history.</p>}
  </main>
}

function Progress() {
  const suggestionData=useWeakPoints()
  const [tab,setTab]=useState<'overview'|'muscles'>('overview')
  const [data,setData]=useState<Data|null>(null)
  const [notice,setNotice]=useState('')
  const [now]=useState(()=>new Date())
  const [month,setMonth]=useState(()=>localDateKey(new Date()))
  const [exercise,setExercise]=useState('')
  const [names,setNames]=useState<Record<string,string>>({})

  useEffect(()=>{
    if(!db) return
    let active=true
    Promise.all([
      db.from('coach_workout_sessions').select('id,started_at,ended_at,day_index,plan_id').order('started_at',{ascending:false}),
      db.from('coach_session_sets').select('id,session_id,exercise_key,weight,reps,hold_seconds,form_score,pain_flag,created_at').order('created_at',{ascending:false}),
      db.from('coach_form_sessions').select('*').order('created_at',{ascending:false}),
      db.from('coach_workout_plans').select('created_at,plan,plan_version').eq('is_active',true).maybeSingle(),
    ]).then(([sessions,sets,form,plan])=>{
      if(!active) return
      if(sessions.error||sets.error||form.error||plan.error){setNotice('Could not load training history.');return}
      const row=plan.data
      const schedule=row?.plan_version===2 ? {weekdays:(row.plan as PlanV2).days.map(day=>day.weekday),since:localDateKey(new Date(row.created_at))}:null
      setData({sessions:sessions.data,sets:sets.data,form:form.data,schedule})
      const activeNames=row?.plan_version===2?Object.fromEntries((row.plan as PlanV2).days.flatMap(day=>day.exercises.map(item=>[item.key,item.name]))):{}
      setNames(activeNames)
    })
    return()=>{active=false}
  },[])

  const options=[...new Set([...(data?.sets??[]).map(item=>item.exercise_key),...(data?.form??[]).map(item=>item.exercise_key)])]
  const chosen=options.includes(exercise)?exercise:options[0]??''
  useEffect(()=>{
    if(!chosen) return
    const abort=new AbortController()
    const key=chosen.split(':').at(-1)??chosen
    fetch('/api/exercises/catalog?q='+encodeURIComponent(key.replaceAll('-',' ')),{signal:abort.signal}).then(async response=>{
      if(!response.ok)return
      const {entries}=await response.json() as {entries:CatalogEntry[]}
      const item=entries.find(entry=>entry.key===chosen)
      if(item&&!abort.signal.aborted) setNames(current=>({...current,[chosen]:item.name}))
    }).catch(()=>{})
    return()=>abort.abort()
  },[chosen])

  if(!data) return <p role="status">{notice||'Loading training history…'}</p>
  const trained=trainedDates(data.sessions)
  const selected=parseLocalDate(month)
  const first=new Date(selected.getFullYear(),selected.getMonth(),1,12)
  const last=new Date(selected.getFullYear(),selected.getMonth()+1,0,12)
  const calendar=monthlyCalendar(selected,data.schedule,trained,now)
  const week=weekStart(now)
  const weekly=adherence(week,plusDays(week,6),data.schedule,trained,now)
  const monthly=adherence(first,last,data.schedule,trained,now)
  const streak=streaks(data.schedule,trained,now)
  const badges=trainingBadges(data.sessions,data.sets,data.form,data.schedule,now)
  const review=reviewMetrics(data.sessions,data.sets,data.form,data.schedule,now)
  const daily=sessionsByWeekday(data.sessions)
  const max=Math.max(1,...daily)
  const strong=daily.indexOf(Math.max(...daily))
  const weak=daily.indexOf(Math.min(...daily))
  function changeMonth(delta:number) {
    setMonth(localDateKey(new Date(selected.getFullYear(),selected.getMonth()+delta,1,12)))
  }

  return <>
    <div className="actions" aria-label="Progress views">
      <button type="button" className="secondary" aria-pressed={tab==='overview'} onClick={()=>setTab('overview')}>Overview</button>
      <button type="button" className="secondary" aria-pressed={tab==='muscles'} onClick={()=>setTab('muscles')}>Muscles</button>
    </div>
    {tab==='muscles' ? <TrainingMuscleMap usage={suggestionData?.usage}/> : <div className="progress-grid">
      <section className="panel">
        <h2>Training calendar</h2>
        <div className="actions"><button className="secondary" onClick={()=>changeMonth(-1)}>Previous</button><strong>{selected.toLocaleDateString('en',{month:'long',year:'numeric'})}</strong><button className="secondary" onClick={()=>changeMonth(1)}>Next</button></div>
        <div className="progress-calendar" aria-label="Monthly training calendar">
          {[...weekdayNames.slice(1),weekdayNames[0]].map(day=><strong key={day}>{day.slice(0,3)}</strong>)}
          {Array.from({length:calendar.offset},(_,i)=><span key={i}/>)}
          {calendar.days.map(day=><span key={day.key} data-status={day.status} title={day.key+' · '+day.status} aria-label={day.key+' '+day.status}>{day.date.getDate()}</span>)}
        </div>
        <p>Green: trained · Amber: missed · Outline: planned · Gray: rest</p>
      </section>
      <section className="panel">
        <h2>Adherence</h2>
        <p>Based on your current active plan and completed workouts.</p>
        <ul><li>This week: {weekly.percent===null?'No planned days yet':weekly.percent+'% ('+weekly.hit+'/'+weekly.total+')'}</li>
          <li>Selected month: {monthly.percent===null?'No planned days':monthly.percent+'% ('+monthly.hit+'/'+monthly.total+')'}</li>
          <li>Current streak: {streak.current} planned days</li><li>Best streak: {streak.best} planned days</li></ul>
        <h3>Sessions by weekday</h3>
        {daily.some(Boolean)?<>
          <ol className="progress-weekdays">{daily.map((count,i)=><li key={i}><span>{weekdayNames[i]}</span><meter min="0" max={max} value={count}/><span>{count}</span></li>)}</ol>
          <p>{daily[strong]!==daily[weak]?'Most sessions: '+weekdayNames[strong]+' · Fewest: '+weekdayNames[weak]:'Sessions are evenly spread across the week.'}</p>
        </>:<p>No completed workouts yet.</p>}
      </section>
      <Chart title="Weekly training volume (kg × reps)" points={data.sets.length?weeklyVolume(data.sets,data.sessions,now):[]}/>
      <section className="panel">
        <h2>Exercise history</h2>
        {options.length ? <label>Exercise <select value={chosen} onChange={event=>setExercise(event.target.value)}>{options.map(key=><option key={key} value={key}>{names[key]??key.split(':').at(-1)?.replaceAll('-',' ')}</option>)}</select></label> : <p>Log a workout or finish a form check to see exercise trends.</p>}
      </section>
      {chosen && <><Chart title="Weight progression (kg)" points={weightTrend(data.sets,chosen)}/>
        <Chart title="Form score (%)" points={cameraTrend(data.form,chosen,'form_score')}/>
        <Chart title="Best hold (seconds)" points={cameraTrend(data.form,chosen,'best_hold_seconds')}/></>}
    </div>}
    <WeakPointPanel data={suggestionData}/>
    <div className="progress-grid">
      <WeeklyReview deload={review.deload}/>
      <section className="panel"><h2>Training badges</h2>
        {badges.some(badge=>badge.earned)?<ul>{badges.filter(badge=>badge.earned).map(badge=><li key={badge.label}>{badge.label}</li>)}</ul>:<p>Complete your first session to earn a badge.</p>}
      </section>
    </div>
  </>
}




