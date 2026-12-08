import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/engines/catalog'
import {muscleProgress,weakPoints} from '../src/engines/weakPoints'
import {parseLocalDate,type FormRecord,type TrainingSession,type TrainingSet} from '../src/engines/stats'

const today=parseLocalDate('2026-12-09')
const date=today.toISOString()
const catalog=createCatalog()
const squat=catalog.find(entry=>entry.pattern==='squat')!
const sessions:TrainingSession[]=[{id:'a',started_at:date,ended_at:date,day_index:3,plan_id:null}]
const sets:TrainingSet[]=[{id:'s',session_id:'a',exercise_key:squat.key,weight:20,reps:10,hold_seconds:null,form_score:75,pain_flag:false,created_at:date}]

test('credits a primary muscle fully and a secondary muscle half',()=>{
  const week=muscleProgress(catalog,sets,sessions,today)
  assert.equal(week.quads.volume,200)
  assert.equal(week.glutes.volume,100)
  assert.equal(week.chest.neglected,true)
  assert.equal(muscleProgress(catalog,[],[],today).chest.neglected,false)
})

test('recurring form cues count distinct sessions across different exercise keys',()=>{
  const base={pattern:'squat',analysis_level:'partial',view:'front',reps:1,clean_reps:0,hold_seconds:null,best_hold_seconds:null,form_score:0,mistakes:{'squat.kneeInward':1}} as const
  const rows:FormRecord[]=Array.from({length:5},(_,i)=>({...base,id:String(i),session_id:i<2?'same':String(i),exercise_key:'exercise:'+i,created_at:date+i}))
  const week=muscleProgress(catalog,sets,sessions,today)
  assert.equal(weakPoints(['Chest'],week,rows).filter(item=>item.label==='Chest').length,1)
  assert.ok(weakPoints([],week,rows).some(item=>item.id==='squat.kneeInward'))
  assert.equal(weakPoints([],week,rows.slice(0,3)).some(item=>item.id==='squat.kneeInward'),false)
})

