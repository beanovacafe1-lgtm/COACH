'use client'

import Link from 'next/link'
import {useEffect,useState,type FormEvent} from 'react'
import {accountClient as db,useAccountSession} from '../../engines/account'
import {nextPlannedDay,nextWeight} from '../../engines/progression'
import type {PlanV2} from '../../engines/planner'
import TrainingHeader from '../training-header'
import TrainingReminder from '../training-reminder'
import InjuryNotice from '../injury-notice'
import ExerciseCoach from '../coach/exercise-coach'
import type {CatalogEntry} from '../../engines/catalog'
import type {FormSummary} from '../../engines/form-summary'

const days=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']
type Session={id:string;day_index:number;ended_at:string|null}
type SetRow={id:string;session_id:string;exercise_key:string;set_number:number;weight:number|null;reps:number|null;hold_seconds:number|null;form_score:number|null;pain_flag:boolean}
type Day=PlanV2['days'][number]
type Exercise=Day['exercises'][number]
const fields='id,session_id,exercise_key,set_number,weight,reps,hold_seconds,form_score,pain_flag'
const limits={maxSets:30,maxWeight:99999.99,maxReps:500,maxHold:3600} as const

export default function WorkoutPage() {
  const auth=useAccountSession()
  return <main className="account-page"><TrainingHeader active="workout"/>
    <section className="intro"><h1>Workout</h1><p>Log your sets and take a break between efforts.</p></section>
    {auth ? <Workout key={auth.user.id} owner={auth.user.id}/> : <p><Link href="/account">Sign in and activate a training plan</Link> to start logging.</p>}
  </main>
}

function Workout({owner}:{owner:string}) {
  const [plan,setPlan]=useState<{id:string;plan:PlanV2}|null>(null)
  const [sessions,setSessions]=useState<Session[]>([])
  const [recent,setRecent]=useState<SetRow[]>([])
  const [weekday,setWeekday]=useState<number|null>(null)
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(true)
  const [ended,setEnded]=useState<string|null>(null)

  useEffect(()=>{
    if(!db) return
    const client=db
    let alive=true
    client.from('coach_workout_plans').select('id,plan,plan_version').eq('is_active',true).maybeSingle().then(async result=>{
      if(!alive) return
      if(result.error||!result.data||result.data.plan_version!==2){
        setNotice(result.error?'Could not load the active plan.':'Activate a current plan from My training to start a workout.')
        setBusy(false)
        return
      }
      const active={id:result.data.id,plan:result.data.plan as PlanV2}
      const [open,history]=await Promise.all([
        client.from('coach_workout_sessions').select('id,day_index,ended_at').eq('plan_id',active.id).is('ended_at',null),
        client.from('coach_session_sets').select(fields).order('created_at',{ascending:false}).limit(250),
      ])
      if(!alive) return
      if(open.error||history.error){setNotice('Could not load workout history. Reload to try again.');setBusy(false);return}
      setPlan(active)
      setSessions(open.data)
      setRecent(history.data)
      setWeekday(nextPlannedDay(active.plan.days.map(day=>day.weekday),new Date().getDay())??null)
      setBusy(false)
    })
    return ()=>{alive=false}
  },[])

  const day=plan?.plan.days.find(item=>item.weekday===weekday)
  const session=sessions.find(item=>item.day_index===weekday)
  const logged=recent.filter(row=>row.session_id===session?.id)

  async function start() {
    if(!db||!day||!plan||busy||session) return
    setBusy(true)
    const values={plan_id:plan.id,day_index:day.weekday}
    const created=await db.from('coach_workout_sessions').insert(values).select('id,day_index,ended_at').single()
    const result=created.error?.code==='23505'
      ? await db.from('coach_workout_sessions').select('id,day_index,ended_at').match(values).is('ended_at',null).single()
      : created
    setBusy(false)
    if(result.error||!result.data){setNotice('Could not start the workout. Try again.');return}
    setEnded(null)
    setNotice('')
    setSessions(current=>[...current,result.data])
  }

  async function finish() {
    if(!db||!session||busy) return
    setBusy(true)
    const time=new Date().toISOString()
    const {error}=await db.from('coach_workout_sessions').update({ended_at:time}).eq('id',session.id).is('ended_at',null).select('id').single()
    setBusy(false)
    if(error){setNotice('Could not finish the workout. Try again.');return}
    setSessions(current=>current.map(item=>item.id===session.id?{...item,ended_at:time}:item))
    setEnded(session.id)
  }

  function remember(row:SetRow) {
    setRecent(current=>[row,...current.filter(item=>item.id!==row.id)])
  }

  return <>
    <TrainingReminder owner={owner} completed={ended}/>
    <p>Train within a comfortable range. Stop if you feel pain. Spotter provides general training guidance.</p>
    <InjuryNotice/>
    {notice && <p role="status">{notice} <Link href="/account">My training</Link></p>}
    {day && <section className="panel">
      <div className="actions">
        <label>Workout day <select value={weekday??''} disabled={busy} onChange={event=>{setWeekday(Number(event.target.value));setEnded(null)}}>{plan?.plan.days.map(item=><option key={item.weekday} value={item.weekday}>{days[item.weekday]} · {item.focus}</option>)}</select></label>
        {!session && <button disabled={busy} onClick={()=>void start()}>Start workout</button>}
        {session && !session.ended_at && <button disabled={busy} onClick={()=>void finish()}>Finish workout</button>}
      </div>
      {ended===session?.id && ended && <div role="status"><h2>Workout complete</h2><p>{logged.filter(row=>row.reps!==null||row.hold_seconds!==null).length} sets logged.</p></div>}
      <div className="lesson-list">{day.exercises.map(exercise=><ExerciseLog key={day.weekday+':'+exercise.key} exercise={exercise} session={session}
        rows={logged.filter(row=>row.exercise_key===exercise.key)} history={recent.filter(row=>row.exercise_key===exercise.key&&row.session_id!==session?.id)} onSave={remember}
        onDelete={id=>setRecent(current=>current.filter(row=>row.id!==id))}/>)}</div>
    </section>}
    {!day && busy && <p role="status">Loading workout…</p>}
  </>
}

function ExerciseLog({exercise,session,rows,history,onSave,onDelete}:{
  exercise:Exercise;session?:Session;rows:SetRow[];history:SetRow[];onSave:(row:SetRow)=>void;onDelete:(id:string)=>void
}) {
  const [catalogEntry,setCatalogEntry]=useState<CatalogEntry|null>(null)
  useEffect(()=>{
    const abort=new AbortController()
    fetch('/api/exercises/catalog?q='+encodeURIComponent(exercise.name),{signal:abort.signal}).then(async response=>{
      if(!response.ok) return
      const {entries}=await response.json() as {entries:CatalogEntry[]}
      if(!abort.signal.aborted) setCatalogEntry(entries.find(item=>item.key===exercise.key)??null)
    }).catch(()=>{})
    return ()=>abort.abort()
  },[exercise.key,exercise.name])

  const lastWeight=history.find(row=>row.weight!==null)?.weight??null
  const [plannedWeight,setPlannedWeight]=useState(lastWeight===null?'':String(lastWeight))
  const [extra,setExtra]=useState<number[]>([])
  const [removed,setRemoved]=useState<number[]>([])
  const [restRequest,setRestRequest]=useState(0)
  const [remaining,setRemaining]=useState(0)
  const [cameraSet,setCameraSet]=useState<number|null>(null)
  const [pending,setPending]=useState<number|null>(null)
  const [notice,setNotice]=useState('')
  const numbers=[...new Set([...Array.from({length:exercise.sets},(_,i)=>i+1),...rows.map(row=>row.set_number),...extra])].filter(number=>!removed.includes(number)).sort((a,b)=>a-b)

  useEffect(()=>{
    if(!restRequest) return
    const restUntil=Date.now()+exercise.restSeconds*1000
    const timer=window.setInterval(()=>{
      const seconds=Math.max(0,Math.ceil((restUntil-Date.now())/1000))
      setRemaining(seconds)
      if(!seconds) window.clearInterval(timer)
    },250)
    return ()=>window.clearInterval(timer)
  },[restRequest,exercise.restSeconds])

  async function log(event:FormEvent<HTMLFormElement>,number:number,row?:SetRow) {
    event.preventDefault()
    if(!db||!session||session.ended_at||pending!==null) return
    const data=new FormData(event.currentTarget)
    const weight=String(data.get('weight')??'').trim()
    const actual=Number(data.get('actual'))
    const values={weight:weight===''?null:Number(weight),reps:exercise.holdSeconds?null:actual,hold_seconds:exercise.holdSeconds?actual:null}
    setPending(number)
    const saved= row ? await db.from('coach_session_sets').update(values).eq('id',row.id).select(fields).single()
      : await db.from('coach_session_sets').insert({...values,session_id:session.id,exercise_key:exercise.key,set_number:number}).select(fields).single()
    setPending(null)
    if(saved.error||!saved.data){setNotice('Set could not be saved. Try again.');return}
    onSave(saved.data)
    setNotice('Set saved.')
    setRemaining(exercise.restSeconds)
    setRestRequest(current=>current+1)
  }

  async function remove(number:number,row?:SetRow) {
    if(pending!==null||session?.ended_at) return
    if(row && db){
      setPending(number)
      const {error}=await db.from('coach_session_sets').delete().eq('id',row.id)
      setPending(null)
      if(error){setNotice('Set could not be removed.');return}
      onDelete(row.id)
    }
    setRemoved(current=>[...current,number])
  }

  const selectedSet=cameraSet!==null&&numbers.includes(cameraSet)?cameraSet:numbers.find(value=>!rows.some(row=>row.set_number===value&&(row.reps!==null||row.hold_seconds!==null)))??numbers.at(-1)
  async function saveForm(summary:FormSummary,pain:boolean) {
    if(!db||!session||session.ended_at||selectedSet===undefined) return false
    const {data,error}=await db.rpc('save_coach_form_set',{target_session:session.id,target_set:selectedSet,summary,reported_pain:pain})
    if(error||!data) return false
    onSave(data as SetRow)
    return true
  }
  const progression=exercise.reps ? nextWeight(rows.find(row=>row.weight!==null)?.weight??null,Number(exercise.reps.split('-').at(-1)),rows,exercise.sets) : null
  return <article className="lesson">
    <h2>{exercise.name}</h2>
    <p>{exercise.sets} sets · {exercise.holdSeconds?exercise.holdSeconds+' seconds':exercise.reps+' reps'} · {exercise.restSeconds} seconds rest</p>
    <p>Last weight: {lastWeight===null?'No previous weight':lastWeight+' kg'}</p>
    {!session && <label>Planned weight (kg) <input type="number" min="0" max={limits.maxWeight} step=".01" value={plannedWeight} onChange={event=>setPlannedWeight(event.target.value)}/></label>}
    {session && numbers.map(number=>{
      const row=rows.find(item=>item.set_number===number)
      return <form key={number} className="workout-set" onSubmit={event=>void log(event,number,row)}>
        <strong>Set {number}</strong>
        <label>Weight (kg) <input name="weight" type="number" min="0" max={limits.maxWeight} step=".01" defaultValue={row?.weight??plannedWeight} disabled={!!session.ended_at}/></label>
        <label>{exercise.holdSeconds?'Seconds':'Reps'} <input name="actual" type="number" min="1" max={exercise.holdSeconds?limits.maxHold:limits.maxReps} defaultValue={row?.reps??row?.hold_seconds??undefined} required disabled={!!session.ended_at}/></label>
        {!session.ended_at && <><button disabled={pending!==null}>{row?'Update set':'Log set'}</button><button type="button" className="secondary" disabled={pending!==null} onClick={()=>void remove(number,row)}>Remove</button></>}
      </form>
    })}
    {session && !session.ended_at && numbers.length<limits.maxSets && <button type="button" className="secondary" onClick={()=>{
      const next=Array.from({length:limits.maxSets},(_,i)=>i+1).find(number=>!numbers.includes(number))
      if(next){setRemoved(current=>current.filter(value=>value!==next));setExtra(current=>[...new Set([...current,next])])}
    }}>Add set</button>}
    {notice && <p role="status">{notice}</p>}
    {catalogEntry && session && !session.ended_at && selectedSet!==undefined && <>
      <label>Form check set <select value={selectedSet} onChange={event=>setCameraSet(Number(event.target.value))}>{numbers.map(number=><option key={number} value={number}>Set {number}</option>)}</select></label>
      <ExerciseCoach key={selectedSet} entry={catalogEntry} holdTarget={exercise.holdSeconds??undefined} onResult={saveForm}/>
    </>}
    {remaining>0 && !session?.ended_at && <p>Rest <strong>{remaining}s</strong></p>}
    {session?.ended_at && progression && <p>{progression.message}{progression.kind==='increase'?' Suggested weight: '+progression.weight+' kg.':''}</p>}
  </article>
}






