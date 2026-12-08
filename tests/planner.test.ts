import {test} from 'node:test'
import assert from 'node:assert/strict'
import {createCatalog} from '../src/engines/catalog'
import {candidateExercises,validatePlan} from '../src/engines/planner'
import {initialTrainingProfile} from '../src/engines/training-profile'

const input={...initialTrainingProfile,preferences:''}
const catalog=createCatalog()
const squat=catalog.find(item=>item.pattern==='squat')!
const plank=catalog.find(item=>item.pattern==='holdPlank')!
const move={key:squat.key,sets:2,reps:'8-12',holdSeconds:null,restSeconds:60}
const day={weekday:1,focus:'Full body',notes:null,exercises:[move]}

test('candidates respect equipment and conservative movement restrictions',()=>{
  assert.ok(candidateExercises(catalog,input).includes(squat))
  assert.equal(candidateExercises(catalog,{...input,injuries:'Knee'}).includes(squat),false)
  assert.deepEqual(candidateExercises(catalog,{...input,injuries:'Unrecognized restriction'}),[])
  assert.ok(candidateExercises(catalog,input).every(item=>item.equipment.includes('bodyweight')))
})

test('validates catalog keys, unique weekdays, ranges and hold prescriptions',()=>{
  assert.equal(validatePlan({title:'Plan',days:[day]},[squat],1)?.days[0].exercises[0].name,squat.name)
  assert.equal(validatePlan({title:'Plan',days:[day]},[],1),null)
  assert.equal(validatePlan({title:'Plan',days:[day,day]},[squat],2),null)
  assert.equal(validatePlan({title:'Plan',days:[{...day,exercises:[{...move,reps:'12-8'}]}]},[squat],1),null)
  assert.equal(validatePlan({title:'Plan',days:[{...day,exercises:[{...move,key:plank.key}]}]},[plank],1),null)
})

