'use client'

import {useEffect,useState} from 'react'
import {accountClient as db,useAccountSession} from '../../engines/account'
import {localDateKey} from '../../engines/stats'
import type {MuscleWeek,WeakPoint} from '../../engines/weakPoints'
import type {Muscle} from '../../engines/learning'

export type WeakData={usage:Record<Muscle,MuscleWeek>;points:WeakPoint[];hasProfile:boolean;enabled:boolean}

export function useWeakPoints() {
  const auth=useAccountSession()
  const token=auth?.access_token
  const [record,setRecord]=useState<{token:string;data:WeakData|null}|null>(null)
  useEffect(()=>{
    if(!token) return
    const abort=new AbortController()
    fetch('/api/workouts/weak-points?date='+localDateKey(new Date()),{headers:{Authorization:'Bearer '+token},signal:abort.signal})
      .then(async response=>response.ok?await response.json() as WeakData:null)
      .catch(()=>null).then(data=>{if(!abort.signal.aborted)setRecord({token,data})})
    return()=>abort.abort()
  },[token])
  return record?.token===token?record?.data:null
}

export default function WeakPointPanel({data,onToggle}:{data:WeakData|null|undefined;onToggle?:(enabled:boolean)=>void}) {
  const auth=useAccountSession()
  const [override,setOverride]=useState<boolean|null>(null)
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  const enabled=override??data?.enabled??false
  async function toggle(value:boolean){
    if(!db||!auth||!data?.hasProfile||busy) return
    setBusy(true)
    const {error}=await db.from('coach_profiles').update({use_detected_weak_points:value}).eq('user_id',auth.user.id).select('user_id').single()
    setBusy(false)
    if(error){setNotice('Could not update your planning preference.');return}
    setOverride(value)
    onToggle?.(value)
    setNotice('Planning preference saved.')
  }
  return <section className="panel">
    <h2>Weak-point suggestions</h2>
    {data?.points.length?<ul>{data.points.map(point=><li key={point.id}>{point.label} · {point.kind==='reported'?'Self-reported':point.kind==='neglected'?'No sets recorded this week':'Recurring camera cue'}</li>)}</ul>:<p>Suggestions appear after you add priorities or log training.</p>}
    <label><input type="checkbox" checked={enabled} disabled={!data?.hasProfile||busy} onChange={event=>void toggle(event.target.checked)}/> Use in my next plan</label>
    {!data?.hasProfile && <p>Save a training profile to enable this preference.</p>}
    {notice && <p role="status">{notice}</p>}
  </section>
}

