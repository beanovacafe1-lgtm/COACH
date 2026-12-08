import {createOpenAI} from '@ai-sdk/openai'
import {generateText,Output} from 'ai'
import {z} from 'zod'
import {trainingClient} from '../../../../engines/training-data'
import {reviewMetrics} from '../../../../engines/training-review'
import {localDateKey,parseLocalDate,weekStart,type FormRecord,type Schedule,type TrainingSession,type TrainingSet} from '../../../../engines/stats'
import type {PlanV2} from '../../../../engines/planner'

const limits={rows:1000,timeout:18000,maxZone:80} as const
const advice={
  consistency:'Reserve a specific time for the next planned workout.',
  logging:'Log your work sets consistently so you can compare sessions.',
  technique:'Review one recurring camera cue before your next set.',
  recovery:'Keep recovery time between your harder sessions.',
  continue:'Keep following the schedule that has been working for you.',
} as const
const output=z.object({summary:z.string().min(1).max(450),focus:z.enum(['consistency','logging','technique','recovery','continue'])})
const reviewFields='week_start,summary,suggestions'

function zonedDate(time:string|Date,formatter:Intl.DateTimeFormat) {
  const values=Object.fromEntries(formatter.formatToParts(new Date(time)).map(part=>[part.type,part.value]))
  return parseLocalDate(values.year+'-'+values.month+'-'+values.day)
}

export async function POST(request:Request) {
  const db=await trainingClient(request)
  if(!db) return Response.json({error:'Sign in to generate a review.'},{status:401})
  const apiKey=process.env.OPENAI_API_KEY
  if(!apiKey) return Response.json({error:'Weekly reviews are awaiting setup.'},{status:503})
  const input=z.object({timeZone:z.string().min(1).max(limits.maxZone)}).safeParse(await request.json().catch(()=>null))
  if(!input.success) return Response.json({error:'Set your local time zone.'},{status:400})
  let formatter:Intl.DateTimeFormat
  try {
    formatter=new Intl.DateTimeFormat('en-CA',{timeZone:input.data.timeZone,year:'numeric',month:'2-digit',day:'2-digit'})
  } catch {return Response.json({error:'Invalid time zone.'},{status:400})}
  const now=zonedDate(new Date(),formatter)
  const week=localDateKey(weekStart(now))
  const existing=await db.from('coach_weekly_reviews').select(reviewFields).eq('week_start',week).maybeSingle()
  if(existing.error) return Response.json({error:'Could not load your review.'},{status:503})
  if(existing.data) return Response.json(existing.data)
  const [workouts,logs,camera,plan,profile]=await Promise.all([
    db.from('coach_workout_sessions').select('id,started_at,ended_at,day_index,plan_id').order('started_at',{ascending:false}).limit(limits.rows),
    db.from('coach_session_sets').select('id,session_id,exercise_key,weight,reps,hold_seconds,form_score,pain_flag,created_at').order('created_at',{ascending:false}).limit(limits.rows),
    db.from('coach_form_sessions').select('*').order('created_at',{ascending:false}).limit(limits.rows),
    db.from('coach_workout_plans').select('plan,plan_version,created_at').eq('is_active',true).maybeSingle(),
    db.from('coach_profiles').select('goal').maybeSingle(),
  ])
  if(workouts.error||logs.error||camera.error||plan.error||profile.error) return Response.json({error:'Could not load your training stats.'},{status:503})
  const row=plan.data
  const schedule:Schedule|null=row?.plan_version===2?{weekdays:(row.plan as PlanV2).days.map(day=>day.weekday),since:localDateKey(zonedDate(row.created_at,formatter))}:null
  const sessions=(workouts.data as TrainingSession[]).map(item=>({...item,started_at:zonedDate(item.started_at,formatter).toISOString()}))
  const forms=(camera.data as FormRecord[]).map(item=>({...item,created_at:zonedDate(item.created_at,formatter).toISOString()}))
  const metrics=reviewMetrics(sessions,logs.data as TrainingSet[],forms,schedule,now)
  if(!metrics.sessions&&!metrics.sets&&metrics.averageForm===null) return Response.json({error:'Complete a workout or form check before generating a review.'},{status:422})
  const quota=await db.rpc('consume_coach_review_request')
  if(quota.error||!quota.data) return Response.json({error:quota.error?'Weekly reviews are temporarily unavailable.':'You have reached today’s review limit.'},{status:quota.error?503:429})
  try {
    const result=await generateText({
      model:createOpenAI({apiKey})(process.env.OPENAI_WORKOUT_MODEL||'gpt-4.1-mini'),
      output:Output.object({schema:output}),maxRetries:0,maxOutputTokens:350,abortSignal:AbortSignal.timeout(limits.timeout),
      system:'Write two short, encouraging English sentences derived only from the supplied numeric training aggregates and goal. Every claim must follow directly from the numbers. Null means unmeasured. Do not diagnose, infer injuries, or provide load, set, rep, or treatment prescriptions. Choose one focus label that matches the data.',
      prompt:JSON.stringify({goal:profile.data?.goal??'General fitness',...metrics}),
    })
    const suggestions=[advice[result.output.focus],...(metrics.deload?['Consider a lighter week. Recent volume rose while form scores fell or planned sessions were missed.']:[])]
    const saved=await db.from('coach_weekly_reviews').insert({week_start:week,summary:result.output.summary,suggestions}).select(reviewFields).single()
    if(saved.error) return Response.json({error:'Could not save this review.'},{status:502})
    return Response.json(saved.data)
  } catch {return Response.json({error:'Could not generate the weekly review.'},{status:502})}
}

