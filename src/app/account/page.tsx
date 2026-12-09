'use client'

import TrainingHeader from '../training-header'
import TrainingReminder from '../training-reminder'
import WeakPointPanel,{useWeakPoints} from '../progress/weak-point-panel'
import { useEffect, useState, type FormEvent } from 'react'
import { accountClient as db, useAccountSession } from '../../engines/account'

import PlanView from './plan-view'
import PlannerChat,{type ChatSettings} from './planner-chat'
import type {LegacyPlan,PlanV2} from '../../engines/planner'
import {equipmentTags,type EquipmentTag} from '../../engines/catalog'
import {goals,levels,trainingProfile,type TrainingProfile} from '../../engines/training-profile'
import {muscles} from '../../engines/learning'

type Saved = {id:string;plan:LegacyPlan|PlanV2;plan_version:number;is_active:boolean}
const priorityMuscles=Object.values(muscles)
const maxPriorities=2
export default function AccountPage() {
  const session = useAccountSession()
  const weak=useWeakPoints()
  const [savedProfile,setSavedProfile]=useState<{owner:string;profile:TrainingProfile}|null>(null)
  const [priorities,setPriorities]=useState<{owner:string;names:string[]}|null>(null)
  const [email,setEmail] = useState('')
  const [sent,setSent] = useState(false)
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  const [draft,setDraft] = useState<{owner:string;plan:PlanV2}|null>(null)
  const [snapshot,setSnapshot] = useState<{owner:string;plans:Saved[]|null;favorites:{exercise_key:string;name:string}[]|null}|null>(null)
  const owner = session?.user.id
  const profile=savedProfile?.owner===owner?savedProfile?.profile:null
  const selectedPriorities=priorities?.owner===owner&&priorities
    ? priorities.names
    : priorityMuscles.filter(name=>profile?.weak_points.includes(name)).slice(0,maxPriorities)
  const visible = snapshot?.owner === owner ? snapshot : null
  const activeDraft = draft?.owner === owner ? draft : null

  useEffect(() => {
    if (!db || !owner) return
    let active = true
    db.from('coach_profiles').select('goal,level,days_per_week,session_minutes,equipment,injuries,weak_points').eq('user_id',owner).maybeSingle().then(({data})=>{
      if(!active) return
      const parsed=trainingProfile.safeParse(data)
      if(parsed.success) setSavedProfile({owner,profile:parsed.data})
    })
    Promise.all([
      db.from('coach_workout_plans').select('id,plan,plan_version,is_active').order('created_at',{ascending:false}),
      db.from('coach_favorites').select('exercise_key,name').order('name'),
    ]).then(([plans,favorites]) => {
      if (!active) return
      setSnapshot({owner,plans:plans.data,favorites:favorites.data})
    })
    return () => {active = false}
  },[owner])

  async function signIn(event:FormEvent) {
    event.preventDefault()
    if (!db || busy) return
    setBusy(true)
    try {
      const result = await db.auth.signInWithOtp({email})
      if (result.error) setNotice(result.error.message)
      else {setSent(true);setNotice('Check your email for a sign-in link.')}
    } finally {setBusy(false)}
  }

  async function generate(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const fields=new FormData(event.currentTarget)
    const goal=goals.find(value=>value===fields.get('goal'))
    const level=levels.find(value=>value===fields.get('experience'))
    if(!goal||!level) return
    void draftPlan({
      goal,level,days_per_week:Number(fields.get('days')),session_minutes:Number(fields.get('minutes')),
      equipment:fields.getAll('equipment') as EquipmentTag[],preferences:String(fields.get('preferences')??''),
    })
  }

  async function draftPlan(settings:ChatSettings) {
    if (!session || busy) return
    if(profile?.injuries.trim()) {
      setNotice('Spotter is for people without injuries. Speak with a qualified healthcare professional before exercising.')
      return
    }
    setBusy(true)
    setNotice('')
    setDraft(null)
    try {
      const response = await fetch('/api/workouts/plan',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({
          ...settings,equipment:settings.equipment.length ? settings.equipment : ['bodyweight'],
          injuries:profile?.injuries ?? '',weak_points:selectedPriorities,
        }),
      })
      const data = await response.json()
      if (!response.ok) setNotice(data.error || 'Could not create a draft.')
      else setDraft({owner:session.user.id,plan:data})
    } catch {setNotice('Could not create a draft. Try again.')}
    finally {setBusy(false)}
  }

  async function save() {
    if (!db || !activeDraft || !owner || busy) return
    setBusy(true)
    const {data,error} = await db.from('coach_workout_plans').insert({plan:activeDraft.plan,plan_version:2}).select('id,plan,plan_version,is_active').single()
    setBusy(false)
    if (error) {setNotice('Could not save your plan.');return}
    setSnapshot(previous => ({owner,plans:[data,...(previous?.owner === owner ? previous.plans ?? [] : [])],favorites:previous?.owner === owner ? previous.favorites : null}))
    setDraft(null)
    setNotice('Plan saved.')
  }

  async function activate(id:string) {
    if (!db || !owner || busy) return
    setBusy(true)
    const {data,error}=await db.rpc('set_active_coach_plan',{target:id})
    setBusy(false)
    if (error || !data) {setNotice('Could not activate this plan.');return}
    setSnapshot(current=>current?.owner===owner&&current.plans?{...current,plans:current.plans.map(plan=>({...plan,is_active:plan.id===id}))}:current)
    setNotice('Active plan updated.')
  }

  return <main className="account-page">
    <TrainingHeader active="account">{session && <button className="secondary" onClick={() => {setDraft(null);setSnapshot(null);setSavedProfile(null);setPriorities(null);setSent(false);setNotice('');void db?.auth.signOut()}}>Sign out</button>}</TrainingHeader>
    <section className="intro account-intro"><h1>My <span>training</span></h1><p>{session?.user.email ?? 'Sign in to save exercises and workout plans.'}</p></section>
    {!db && <p>Account sign-in is awaiting setup.</p>}
    {db && !session && <form className="panel account-form account-signin" onSubmit={signIn}>
      <label>Email<input type="email" required value={email} readOnly={sent} onChange={e => setEmail(e.target.value)}/></label>
      <button disabled={busy || sent}>Email me a sign-in link</button>
      {sent && <button type="button" className="secondary" onClick={() => {setSent(false);setNotice('')}}>Use another email</button>}
    </form>}
    {owner && <TrainingReminder key={owner} owner={owner}/> }
    {session && <div className="workspace account-workspace">
      <section className="panel account-planner">
        <h2>Workout planner</h2>
        <details className="planner-equipment">
          <summary>Any muscles you want to prioritize?</summary>
          <fieldset aria-label="Muscles to prioritize">
            <p>Optional. Choose up to two muscles you feel are especially weak.</p>
            <div className="muscle-options">
              {priorityMuscles.map(name=>{
                const picked=selectedPriorities.includes(name)
                return <button key={name} type="button" className="secondary" aria-pressed={picked}
                  disabled={busy||(!picked&&selectedPriorities.length>=maxPriorities)}
                  onClick={()=>setPriorities({owner:session.user.id,names:picked?selectedPriorities.filter(item=>item!==name):[...selectedPriorities,name]})}>{name}</button>
              })}
            </div>
          </fieldset>
        </details>
        {selectedPriorities.length>0 && <p aria-live="polite">{selectedPriorities.join(' · ')}</p>}
        <PlannerChat key={session.user.id} token={session.access_token} busy={busy} onDraft={settings=>void draftPlan(settings)}/>
        {profile?.injuries && <p role="status">This planner cannot diagnose or recommend injury treatment. Ask a qualified clinician which exercises are appropriate.</p>}
        <details className="reference-notes">
          <summary>Enter plan details manually</summary>
          <form key={profile ? JSON.stringify(profile) : "default"} className="account-form" onSubmit={generate}>
          <label>Training days per week<input name="days" type="number" min="1" max="7" defaultValue={profile?.days_per_week ?? 3} required/></label>
          <label>Minutes per session<input name="minutes" type="number" min="15" max="120" defaultValue={profile?.session_minutes ?? 45} required/></label>
          <label>Goal<select name="goal" defaultValue={profile?.goal}><option>Strength</option><option>Build muscle</option><option>General fitness</option></select></label>
          <label>Training experience<select name="experience" defaultValue={profile?.level}><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
          <details className="planner-equipment">
            <summary>Available equipment</summary>
            <fieldset aria-label="Available equipment">
              {equipmentTags.map(tag=><label key={tag}><input type="checkbox" name="equipment" value={tag} defaultChecked={(profile?.equipment ?? ['bodyweight']).includes(tag)}/> {tag}</label>)}
            </fieldset>
          </details>
          <label>Schedule preferences<input name="preferences" placeholder="For example, weekdays only" maxLength={400}/></label>
          <button disabled={busy}>{busy ? 'Please wait…' : 'Draft my plan'}</button>
          </form>
        </details>
        {activeDraft && <section><PlanView plan={activeDraft.plan} version={2}/><p>Review this general training plan before exercising. Stop if you feel pain.</p><button disabled={busy} onClick={() => void save()}>Save plan</button></section>}
      </section>
      <aside className="account-sidebar"><section className="panel">
        <h2>Favorites</h2>
        {visible?.favorites && (visible.favorites.length ? <ul>{visible.favorites.map(item => <li key={item.exercise_key}>{item.name}</li>)}</ul> : <p>Save exercises from Learning.</p>)}
        </section><section className="panel"><h2>My workout plans</h2>
        {visible?.plans && (visible.plans.length ? visible.plans.map(item => <div key={item.id}><PlanView plan={item.plan} version={item.plan_version}/>
          {item.is_active ? <p>Active plan{item.plan_version===2 && <> · <a href="/workout">Start workout</a></>}</p> : <button type="button" className="secondary" disabled={busy} onClick={()=>void activate(item.id)}>Set active</button>}
        </div>) : <p>Your saved plans will appear here.</p>)}
        </section><WeakPointPanel key={"weak:"+session.user.id} data={weak}/></aside>
    </div>}
    {notice && <p role="status">{notice}</p>}
  </main>
}








