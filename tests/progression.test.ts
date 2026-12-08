import assert from 'node:assert/strict'
import test from 'node:test'
import {nextPlannedDay,nextWeight} from '../src/engines/progression'

test('raises weight only after every planned set hits target with sufficient form',()=>{
  assert.equal(nextWeight(20,10,[{reps:10,form_score:75},{reps:11,form_score:95}],2).weight,20.5)
  assert.equal(nextWeight(20,10,[{reps:10,form_score:75}],2).kind,'hold')
  assert.equal(nextWeight(20,10,[{reps:9,form_score:75}],1).kind,'hold')
  assert.equal(nextWeight(20,10,[{reps:10,form_score:null}],1).kind,'hold')
  assert.equal(nextWeight(20,10,[{reps:10,form_score:69}],1).kind,'technique')
  assert.equal(nextWeight(20,10,[{reps:10,form_score:95,pain_flag:true}],1).kind,'hold')
})
test('selects today or the nearest upcoming planned weekday',()=>{
  assert.equal(nextPlannedDay([1,3,5],3),3)
  assert.equal(nextPlannedDay([1,3,5],6),1)
  assert.equal(nextPlannedDay([],6),undefined)
})

