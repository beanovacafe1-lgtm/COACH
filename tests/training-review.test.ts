import assert from 'node:assert/strict'
import {test} from 'node:test'
import {plannedToday,shouldDeload,trainingBadges} from '../src/engines/training-review'
import {parseLocalDate,type TrainingSession} from '../src/engines/stats'

test('deload requires rising volume and a recovery signal across the full window',()=>{
  const weeks=[
    {volume:100,form:90,missed:0},{volume:105,form:90,missed:0},{volume:110,form:85,missed:0},
    {volume:120,form:80,missed:0},{volume:130,form:80,missed:1},
  ]
  assert.equal(shouldDeload(weeks),true)
  assert.equal(shouldDeload(weeks.slice(1)),false)
  assert.equal(shouldDeload(weeks.map(week=>({...week,form:90,missed:0}))),false)
  assert.equal(shouldDeload(weeks.map(week=>({...week,volume:100}))),false)
})
test('reminders stop after a completed workout and badges derive from records',()=>{
  const today=parseLocalDate('2026-12-09')
  const schedule={since:'2026-12-01',weekdays:[3]}
  const empty:TrainingSession[]=[]
  assert.equal(plannedToday(schedule,empty,today),true)
  const trained=[{id:'a',started_at:today.toISOString(),ended_at:today.toISOString(),day_index:3,plan_id:'p'}]
  assert.equal(plannedToday(schedule,trained,today),false)
  assert.equal(trainingBadges(trained,[],[],schedule,today).find(item=>item.label==='First session')?.earned,true)
})

