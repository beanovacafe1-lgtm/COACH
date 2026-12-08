import {createClient,type SupabaseClient} from '@supabase/supabase-js'
import type {CatalogEntry} from './catalog'
import {muscleProgress,weakPoints} from './weakPoints'
import {trainedDates,setVolume,type FormRecord,type TrainingSession,type TrainingSet} from './stats'

const limits={historyRows:1000,recentDays:42,msPerDay:86400000} as const
export async function trainingClient(request:Request) {
  const url=process.env.NEXT_PUBLIC_SUPABASE_URL,key=process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  if(!url||!key) return null
  const token=request.headers.get('authorization')?.match(/^Bearer (\S+)$/i)?.[1]
  if(!token) return null
  const db=createClient(url,key,{global:{headers:{Authorization:'Bearer '+token}},auth:{persistSession:false,autoRefreshToken:false}})
  const {data:{user},error}=await db.auth.getUser(token)
  return user&&!error?db:null
}

export async function trainingSignals(db:SupabaseClient,catalog:CatalogEntry[],now:Date) {
  const cutoff=new Date(now.getTime()-limits.recentDays*limits.msPerDay).toISOString()
  const [profile,sessions,sets,form]=await Promise.all([
    db.from('coach_profiles').select('goal,weak_points,use_detected_weak_points').maybeSingle(),
    db.from('coach_workout_sessions').select('id,started_at,ended_at,day_index,plan_id').not('ended_at','is',null).order('started_at',{ascending:false}).limit(limits.historyRows),
    db.from('coach_session_sets').select('id,session_id,exercise_key,weight,reps,hold_seconds,form_score,pain_flag,created_at').order('created_at',{ascending:false}).limit(limits.historyRows),
    db.from('coach_form_sessions').select('*').order('created_at',{ascending:false}).limit(limits.historyRows),
  ])
  if(profile.error||sessions.error||sets.error||form.error) return null
  const workouts=sessions.data as TrainingSession[],logs=sets.data as TrainingSet[],camera=form.data as FormRecord[]
  const usage=muscleProgress(catalog,logs,workouts,now)
  const current=workouts.filter(row=>row.started_at>=cutoff)
  const ids=new Set(current.map(row=>row.id))
  const completed=logs.filter(row=>ids.has(row.session_id)&&(row.reps!==null||row.hold_seconds!==null))
  const scores=camera.filter(row=>row.created_at>=cutoff&&row.form_score!==null).map(row=>row.form_score!)
  return {
    usage,points:weakPoints(profile.data?.weak_points??[],usage,camera),hasProfile:!!profile.data,
    enabled:profile.data?.use_detected_weak_points??false,
    recent:{sessions:current.length,days:trainedDates(current).size,sets:completed.length,volume:completed.reduce((sum,row)=>sum+setVolume(row),0),
      averageForm:scores.length?Math.round(scores.reduce((sum,n)=>sum+n,0)/scores.length):null},
  }
}

