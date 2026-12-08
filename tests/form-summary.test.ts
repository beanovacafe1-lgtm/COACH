import assert from 'node:assert/strict'
import {test} from 'node:test'
import {formSummary} from '../src/engines/form-summary'
import {initialForm} from '../src/engines/form/analyzer'
import {patternSpecs} from '../src/engines/form/patterns'

test('form summary saves only the numeric outcomes and qualified issue keys',()=>{
  const state={...initialForm(),reps:2,cleanReps:1,score:50,mistakes:{heelLift:1},joints:[29]}
  const result=formSummary('coach:bodyweight-squat',patternSpecs.squat,'side',state)
  assert.deepEqual(result.mistakes,{'squat.heelLift':1})
  assert.equal(result.form_score,50)
  assert.equal(result.hold_seconds,null)
  assert.equal('joints' in result,false)
})

