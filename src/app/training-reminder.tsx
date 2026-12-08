'use client'

import Link from 'next/link'
import {useEffect,useState} from 'react'
import {accountClient as db} from '../engines/account'
import {localDateKey,parseLocalDate,plusDays,type TrainingSession} from '../engines/stats'
import {plannedToday} from '../engines/training-review'
import type {PlanV2} from '../engines/planner'

export default function TrainingReminder({owner,completed}:{owner:string;completed?:string|null}) {
  const [show,setShow]=useState(false)
  useEffect(()=>{
    if(!db||!owner)return
    const now=new Date()
    const start=parseLocalDate(localDateKey(now))
    start.setHours(0,0,0,0)
    let active=true
    Promise.all([
      db.from('coach_workout_plans').select('created_at,plan,plan_version').eq('is_active',true).maybeSingle(),
      db.from('coach_workout_sessions').select('id,started_at,ended_at,day_index,plan_id').gte('started_at',start.toISOString())
        .lt('started_at',plusDays(start,1).toISOString()).not('ended_at','is',null),
    ]).then(([plan,workouts])=>{
      if(!active) return
      const row=plan.data
      const schedule=row?.plan_version===2?{weekdays:(row.plan as PlanV2).days.map(day=>day.weekday),since:localDateKey(new Date(row.created_at))}:null
      setShow(!plan.error&&!workouts.error&&plannedToday(schedule,(workouts.data??[]) as TrainingSession[],now))
    })
    return()=>{active=false}
  },[owner,completed])
  return show?<p className="training-reminder" role="status">You have a workout planned today. <Link href="/workout">Open workout</Link></p>:null
}

