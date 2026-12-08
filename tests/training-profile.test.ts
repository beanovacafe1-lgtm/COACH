import assert from 'node:assert/strict'
import test from 'node:test'
import {initialTrainingProfile,splitWeakPoints,trainingProfile} from '../src/engines/training-profile'

test('validates profile limits and normalizes weak points without dropping distinct entries',()=>{
  assert.ok(trainingProfile.safeParse(initialTrainingProfile).success)
  assert.deepEqual(splitWeakPoints(['Quads'],' quads, balance\nGrip'),['Quads','balance','Grip'])
  assert.equal(trainingProfile.safeParse({...initialTrainingProfile,weak_points:['x'.repeat(81)]}).success,false)
  assert.equal(trainingProfile.safeParse({...initialTrainingProfile,days_per_week:8}).success,false)
})

