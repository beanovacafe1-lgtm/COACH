'use client'

import {useEffect,useState,type FormEvent} from 'react'
import {accountClient as db} from '../../engines/account'
import {equipmentTags} from '../../engines/catalog'
import {muscles} from '../../engines/learning'
import {goals,initialTrainingProfile,levels,splitWeakPoints,trainingLimits as limits,trainingProfile,type TrainingProfile} from '../../engines/training-profile'

const muscleNames=Object.values(muscles) as string[]

export default function ProfileForm({owner,onProfile}:{owner:string;onProfile:(profile:TrainingProfile)=>void}) {
  const [profile,setProfile]=useState(initialTrainingProfile)
  const [extra,setExtra]=useState('')
  const [saved,setSaved]=useState(false)
  const [busy,setBusy]=useState(true)
  const [notice,setNotice]=useState('')

  useEffect(()=>{
    if (!db) return
    let current=true
    db.from('coach_profiles').select('*').eq('user_id',owner).maybeSingle().then(({data,error})=>{
      if (!current) return
      setBusy(false)
      if (error) {setNotice('Could not load your training profile.');return}
      const parsed=trainingProfile.safeParse(data)
      if (!parsed.success) return
      const value=parsed.data
      setSaved(true)
      setProfile(value)
      setExtra(value.weak_points.filter(point=>!muscleNames.includes(point)).join(', '))
      onProfile(value)
    })
    return ()=>{current=false}
  },[owner,onProfile])

  async function save(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!db || busy) return
    const input=trainingProfile.safeParse({...profile,weak_points:splitWeakPoints(profile.weak_points.filter(point=>muscleNames.includes(point)),extra)})
    if (!input.success) {setNotice('Choose equipment and enter up to 10 weak points of 80 characters each.');return}
    setBusy(true)
    const changes={...input.data,updated_at:new Date().toISOString()}
    const response=saved
      ? await db.from('coach_profiles').update(changes).eq('user_id',owner).select('user_id').single()
      : await db.from('coach_profiles').insert(changes)
    setBusy(false)
    if (response.error) {setNotice('Could not save your profile. Try again.');return}
    setSaved(true)
    setProfile(input.data)
    onProfile(input.data)
    setNotice('Training profile saved.')
  }

  const toggleMuscle=(point:string)=>setProfile(current=>({
    ...current,weak_points:current.weak_points.includes(point)?current.weak_points.filter(value=>value!==point):[...current.weak_points,point],
  }))
  return <details className="panel"><summary>Training profile</summary>
    <form className="account-form" onSubmit={save}>
      <label>Goal<select value={profile.goal} onChange={event=>setProfile({...profile,goal:event.target.value as TrainingProfile['goal']})}>{goals.map(goal=><option key={goal}>{goal}</option>)}</select></label>
      <label>Experience<select value={profile.level} onChange={event=>setProfile({...profile,level:event.target.value as TrainingProfile['level']})}>{levels.map(level=><option key={level}>{level}</option>)}</select></label>
      <label>Days per week<input type="number" min={limits.minDays} max={limits.maxDays} value={profile.days_per_week} required onChange={event=>setProfile({...profile,days_per_week:Number(event.target.value)})}/></label>
      <label>Minutes per session<input type="number" min={limits.minMinutes} max={limits.maxMinutes} value={profile.session_minutes} required onChange={event=>setProfile({...profile,session_minutes:Number(event.target.value)})}/></label>
      <fieldset><legend>Available equipment</legend><div className="muscle-options">{equipmentTags.map(tag=><button type="button" key={tag} className="secondary" aria-pressed={profile.equipment.includes(tag)} onClick={()=>setProfile(current=>({...current,equipment:current.equipment.includes(tag)?current.equipment.filter(item=>item!==tag):[...current.equipment,tag]}))}>{tag}</button>)}</div></fieldset>
      <fieldset><legend>Muscles you want to prioritize</legend><div className="muscle-options">{muscleNames.map(point=><button type="button" className="secondary" key={point} aria-pressed={profile.weak_points.includes(point)} onClick={()=>toggleMuscle(point)}>{point}</button>)}</div></fieldset>
      <label>Other weak points (comma separated)<input value={extra} onChange={event=>setExtra(event.target.value)}/></label>
      <label>Injuries or movements to avoid (optional)<textarea value={profile.injuries} maxLength={limits.maxInjury} onChange={event=>setProfile({...profile,injuries:event.target.value})}/></label>
      {profile.injuries.trim() && <p role="status">COACH cannot diagnose or prescribe injury treatment. Ask a qualified clinician which exercises are appropriate before following a plan.</p>}
      <button type="submit" disabled={busy}>Save training profile</button>
      {notice && <p role="status">{notice}</p>}
    </form>
  </details>
}

