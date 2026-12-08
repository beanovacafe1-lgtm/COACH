import {test} from 'node:test'
import assert from 'node:assert/strict'
import {adherence,monthlyCalendar,parseLocalDate,streaks,trainedDates,weeklyVolume,weightTrend,type TrainingSession,type TrainingSet} from '../src/engines/stats'

const today=parseLocalDate('2026-12-09')
const schedule={weekdays:[1,3,5],since:'2026-12-01'}
const sessions:TrainingSession[]=[
  {id:'a',started_at:parseLocalDate('2026-12-04').toISOString(),ended_at:'done',day_index:5,plan_id:'p'},
  {id:'b',started_at:parseLocalDate('2026-12-07').toISOString(),ended_at:'done',day_index:1,plan_id:'p'},
]
test('local calendar and streaks distinguish missed, rest and future days',()=>{
  const trained=trainedDates(sessions)
  const month=monthlyCalendar(today,schedule,trained,today)
  assert.equal(month.days[1].status,'missed')
  assert.equal(month.days[3].status,'trained')
  assert.equal(month.days[8].status,'planned')
  assert.deepEqual(streaks(schedule,trained,today),{current:2,best:2})
  assert.equal(adherence(parseLocalDate('2026-12-01'),today,schedule,trained,today).percent,50)
})

test('volume uses completed sessions and weight progression identifies personal records',()=>{
  const set={id:'set',session_id:'b',exercise_key:'coach:squat',weight:20,reps:10,hold_seconds:null,form_score:90,pain_flag:false,created_at:sessions[1].started_at}
  const rows:TrainingSet[]=[set,{...set,id:'later',weight:18}]
  assert.equal(weeklyVolume(rows,sessions,today).at(-1)?.value,380)
  assert.deepEqual(weightTrend(rows,'coach:squat').map(point=>point.record),[true,false])
})

