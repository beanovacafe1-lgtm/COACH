'use client'

import TrainingHeader from '../training-header'
import { useEffect, useState, type FormEvent } from 'react'
import { accountClient as db, useAccountSession } from '../../engines/account'

type Plan = {title:string;days:{name:string;exercises:{name:string;sets:number;target:string}[]}[]}
type Saved = {id:string;plan:Plan}

function PlanView({plan}:{plan:Plan}) {
  return <><h3>{plan.title}</h3>{plan.days.map((day,index) => <details key={index} open={index === 0}>
    <summary>Day {index+1} · {day.name}</summary>
    <ul>{day.exercises.map((exercise,i) => <li key={i}>{exercise.name} · {exercise.sets} sets · {exercise.target}</li>)}</ul>
  </details>)}</>
}

export default function AccountPage() {
  const session = useAccountSession()
  const [email,setEmail] = useState('')
  const [sent,setSent] = useState(false)
  const [notice,setNotice] = useState('')
  const [busy,setBusy] = useState(false)
  const [draft,setDraft] = useState<{owner:string;plan:Plan}|null>(null)
  const [snapshot,setSnapshot] = useState<{owner:string;plans:Saved[];favorites:{exercise_key:string;name:string}[]}|null>(null)
  const owner = session?.user.id
  const visible = snapshot?.owner === owner ? snapshot : null
  const activeDraft = draft?.owner === owner ? draft : null

  useEffect(() => {
    if (!db || !owner) return
    let active = true
    Promise.all([
      db.from('coach_workout_plans').select('id,plan').order('created_at',{ascending:false}),
      db.from('coach_favorites').select('exercise_key,name').order('name'),
    ]).then(([plans,favorites]) => {
      if (!active) return
      if (plans.error || favorites.error) setNotice('Could not load your saved workouts or favorites.')
      else setSnapshot({owner,plans:plans.data,favorites:favorites.data})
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
    if (!session || busy) return
    const fields = Object.fromEntries(new FormData(event.currentTarget))
    setBusy(true)
    setNotice('')
    setDraft(null)
    try {
      const response = await fetch('/api/workouts/plan',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${session.access_token}`},
        body:JSON.stringify({...fields,days:Number(fields.days),minutes:Number(fields.minutes)}),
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
    const {data,error} = await db.from('coach_workout_plans').insert({plan:activeDraft.plan}).select('id,plan').single()
    setBusy(false)
    if (error) {setNotice('Could not save your plan.');return}
    setSnapshot(previous => ({owner,plans:[data,...(previous?.owner === owner ? previous.plans : [])],favorites:previous?.owner === owner ? previous.favorites : []}))
    setDraft(null)
    setNotice('Plan saved.')
  }

  return <main className="account-page">
    <TrainingHeader active="account">{session && <button className="secondary" onClick={() => {setDraft(null);setSnapshot(null);setSent(false);setNotice('');void db?.auth.signOut()}}>Sign out</button>}</TrainingHeader>
    <section className="intro account-intro"><h1>My <span>training</span></h1><p>{session?.user.email ?? 'Sign in to save exercises and workout plans.'}</p></section>
    {!db && <p>Account sign-in is awaiting setup.</p>}
    {db && !session && <form className="panel account-form account-signin" onSubmit={signIn}>
      <label>Email<input type="email" required value={email} readOnly={sent} onChange={e => setEmail(e.target.value)}/></label>
      <button disabled={busy || sent}>Email me a sign-in link</button>
      {sent && <button type="button" className="secondary" onClick={() => {setSent(false);setNotice('')}}>Use another email</button>}
    </form>}
    {session && <div className="workspace account-workspace">
      <section className="panel account-planner">
        <h2>AI workout planner</h2>
        <details className="reference-notes"><summary>Training reference</summary><p>General resistance-training guidance for healthy adults. Review the generated plan before saving.</p><a href="https://doi.org/10.1249/MSS.0000000000003897">ACSM 2026 position stand</a></details>
        <form className="account-form" onSubmit={generate}>
          <label>Training days per week<input name="days" type="number" min="1" max="7" defaultValue="3" required/></label>
          <label>Minutes per session<input name="minutes" type="number" min="15" max="120" defaultValue="45" required/></label>
          <label>Goal<select name="goal"><option>Strength</option><option>Build muscle</option><option>General fitness</option></select></label>
          <label>Training experience<select name="experience"><option>Beginner</option><option>Intermediate</option><option>Advanced</option></select></label>
          <label>Available equipment<input name="equipment" placeholder="Dumbbells, bench, or bodyweight" maxLength={240} required/></label>
          <label>Schedule preferences<input name="preferences" placeholder="For example, weekdays only" maxLength={400}/></label>
          <button disabled={busy}>{busy ? 'Please wait…' : 'Draft my plan'}</button>
        </form>
        {activeDraft && <section><PlanView plan={activeDraft.plan}/><button disabled={busy} onClick={() => void save()}>Save plan</button></section>}
      </section>
      <aside className="account-sidebar"><section className="panel">
        <h2>Favorites</h2>
        {visible?.favorites.length ? <ul>{visible.favorites.map(item => <li key={item.exercise_key}>{item.name}</li>)}</ul> : <p>Save exercises from Learning.</p>}
        </section><section className="panel"><h2>My workout plans</h2>
        {visible?.plans.length ? visible.plans.map(item => <PlanView key={item.id} plan={item.plan}/>) : <p>Your saved plans will appear here.</p>}
        </section></aside>
    </div>}
    {notice && <p role="status">{notice}</p>}
  </main>
}



