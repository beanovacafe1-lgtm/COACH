import {test} from 'node:test'
import assert from 'node:assert/strict'
import {projectedAngle} from '../src/engines/biomechanics'
const points = [{x:.5,y:.5,visibility:1},{x:0,y:0,visibility:1},{x:1,y:0,visibility:1}]
test('uses pixel aspect ratio and geometric internal angle', () => {
  assert.ok(Math.abs(projectedAngle(points,[0,1,2],200,100,.75)! - 26.565) < .001)
})
test('rejects missing or low-visibility landmarks', () => {
  assert.equal(projectedAngle(points,[0,1,3],200,100,.75),null)
  assert.equal(projectedAngle([{...points[0],visibility:.1},...points.slice(1)],[0,1,2],200,100,.75),null)
})
test('rejects collapsed segments and invalid dimensions', () => {
  assert.equal(projectedAngle(points,[0,0,1],200,100,.75),null)
  assert.equal(projectedAngle(points,[0,1,2],0,100,.75),null)
})

import {bodyAngles, handAngles, updateRange} from '../src/engines/movement'
test('reports visible elbow joints independently of missing lower-body joints', () => {
  const body = Array.from({length: 33}, () => ({x: 0, y: 0, visibility: 0}))
  body[11] = points[0]
  body[13] = points[1]
  body[15] = points[2]
  const result = new Map(bodyAngles(body, 200, 100).map(({label, value}) => [label, value]))
  assert.ok(Math.abs(result.get('Left elbow')! - 26.565) < .001)
  assert.equal(result.get('Left knee'), null)
})
test('measures a finger from a hand-only frame and retains range after tracking loss', () => {
  const hand = Array.from({length: 21}, () => ({x: 0, y: 0}))
  hand[5] = {x:.5, y:.5}
  hand[6] = {x:.5, y:.1}
  hand[7] = {x:.9, y:.1}
  const index = handAngles(hand, 100, 100).find(({label}) => label === 'Index')!
  assert.equal(index.value, 90)
  const first = updateRange(undefined, index.label, index.value)
  const next = updateRange(first, index.label, 110)
  assert.deepEqual(updateRange(next, index.label, null), {label:'Index', value:null, low:90, high:110})
})
import { coachFrame, exercises, initialCoaching } from '../src/engines/exercise'

test('counts a complete exercise cycle and drops partial movements after tracking loss', () => {
  const config = exercises.squat
  let state = initialCoaching
  for (const [time, angle] of [[0,160],[180,160],[380,110],[560,110],[740,160],[920,160]]) {
    state = coachFrame(config, state, angle, time)
  }
  assert.equal(state.count, 1)
  for (const [time, angle] of [[1100,110],[1280,110],[1460,null],[1640,160],[1820,160]] as const) {
    state = coachFrame(config, state, angle, time)
  }
  assert.equal(state.count, 1)
  assert.equal(state.phase, 'outbound')
})

import {checkFraming, exerciseObservation, missing, ready} from '../src/engines/framing'

test('pauses exercise tracking for an empty frame and clipped joints', () => {
  assert.equal(checkFraming([], 'squat', 'Left', 960, 540), missing)
  const pose = Array.from({length:33}, () => ({x:.5, y:.5, visibility:0}))
  Object.assign(pose, {
    11:{x:.5,y:.2,visibility:.95}, 23:{x:.5,y:.45,visibility:.95},
    25:{x:.53,y:.65,visibility:.95}, 27:{x:.52,y:.86,visibility:.95},
  })
  assert.equal(checkFraming(pose, 'squat', 'Left', 960, 540), ready)
  pose[27].y = .99
  assert.match(checkFraming(pose, 'squat', 'Left', 960, 540), /Step back/)
})
test('only suggests a hip adjustment for a visible bent push-up line', () => {
  const pose = Array.from({length:33}, () => ({x:.5,y:.5,visibility:0}))
  Object.assign(pose, {
    11:{x:.2,y:.5,visibility:.95}, 23:{x:.5,y:.72,visibility:.95}, 27:{x:.8,y:.5,visibility:.95},
  })
  assert.match(exerciseObservation(pose, 'pushup', 'Left', 800, 600), /hips/)
  pose[27].visibility = .1
  assert.equal(exerciseObservation(pose, 'pushup', 'Left', 800, 600), '')
})

