import {test} from 'node:test'
import assert from 'node:assert/strict'
import {patternIds} from '../src/engines/patternOverrides'
import {analyzeForm,initialForm} from '../src/engines/form/analyzer'
import {estimatedJoints,patternSpecs,resolvePattern} from '../src/engines/form/patterns'
import {checks,type CheckId,type Observations} from '../src/engines/form/checks'
import type {Frame,PatternSpec} from '../src/engines/form/spec'

function frame(pattern:PatternSpec,degrees:number,visible=true):Frame {
  const p:Frame['image']=Array.from({length:33},()=>({x:.5,y:.5,visibility:0}))
  const pair=pattern.analysisLevel==='limited'&&pattern.mode==='reps'?estimatedJoints[0]:pattern.primary.landmarks
  const [a,b,c]=pair[0]
  const angle=degrees*Math.PI/180
  const data=[[a,.5,.36],[b,.5,.5],[c,.5+.14*Math.sin(angle),.5-.14*Math.cos(angle)]]
  for(const [i,x,y] of data) p[i]={x,y,visibility:visible?1:.1}
  return {image:p,world:[],width:600,height:600}
}
function hold(spec:PatternSpec,state:ReturnType<typeof initialForm>,angle:number,start:number,visible=true) {
  for(let i=0;i<16;i++) state=analyzeForm(spec,state,frame(spec,angle,visible),spec.recommendedView,start+i*90)
  return state
}

test('all declared patterns have specs, count a clean cycle or hold, and gate lost visibility',()=>{
  for(const id of patternIds){
    const spec=patternSpecs[id]
    assert.equal(spec.id,id)
    const low=hold(spec,initialForm(),165,0,false)
    assert.deepEqual([low.reps,low.holdSeconds,low.visible,Object.keys(low.mistakes).length],[0,0,false,0],id)
    if(id==='squat') continue // The existing squat suite exercises the adapter’s rule engine.
    if(spec.mode==='hold'){
      const result=hold(spec,initialForm(),170,0)
      assert.ok(result.holdSeconds>=1,id)
      assert.deepEqual(result.mistakes,{},id)
      continue
    }
    const first=spec.analysisLevel==='limited'?170:spec.primary.direction==='flex'?Math.min(175,spec.primary.startAngle+10):Math.max(5,spec.primary.startAngle-10)
    const second=spec.analysisLevel==='limited'?95:spec.primary.direction==='flex'?spec.primary.turnAngle-4:spec.primary.turnAngle+12
    const start=hold(spec,initialForm(),first,0)
    const turn=hold(spec,start,second,16*90)
    const done=hold(spec,turn,first,32*90)
    assert.equal(done.reps,1,id)
    assert.deepEqual(done.mistakes,{},id)
  }
})

const faults:Record<CheckId,Observations>={
  depthReached:{angle:125},rangeOfMotion:{range:10},lockout:{endAngle:120},torsoLean:{torso:70},straightLine:{line:140},
  kneeInward:{kneeRatio:.65},heelLift:{heelLift:.22},elbowFlare:{flare:80},upperArmDrift:{armDrift:65},
  shoulderShrug:{shrug:.1},momentumSwing:{swing:22},leftRightSymmetry:{asymmetry:30},hipLevel:{hipLevel:.3},
  shoulderLevel:{shoulderLevel:.31},lateralLean:{lateral:30},wristOverElbow:{wrist:35},limbExtension:{limb:120},
  hipExtension:{hip:125},tempoTooFast:{repMs:300},noElbowBend:{elbow:120},
}
test('checks flag the corresponding fault and remain silent when evidence is missing',()=>{
  for(const id of Object.keys(checks) as CheckId[]){
    assert.equal(checks[id].fails(faults[id]),true,id)
    assert.equal(checks[id].fails({}),false,id)
  }
  const unknown=resolvePattern('external:unknown',null)
  assert.equal(unknown.analysisLevel,'limited')
  assert.deepEqual(unknown.checks,[])
  assert.equal(resolvePattern('external:unknown',null,30).mode,'hold')
})

test('overhead press flags the misaligned elbow and wrist only while the bent arm is visible',()=>{
  const spec=resolvePattern('coach:dumbbell-shoulder-press','verticalPush')
  const sample=frame(spec,90,false)
  function point(index:number,x:number,y:number,visibility=1) {
    sample.image[index]={x,y,visibility}
  }
  point(11,.35,.42);point(13,.25,.49);point(15,.18,.38)
  point(12,.65,.42);point(14,.75,.49);point(16,.75,.37)
  point(23,.35,.67);point(24,.65,.67)
  function observe() {
    let state=initialForm()
    for(let step=0;step<5;step++) state=analyzeForm(spec,state,sample,'front',step*90)
    return state
  }
  assert.equal(observe().cue,'wristOverElbow')
  assert.deepEqual(observe().joints,[13,15])
  point(15,.25,.37)
  assert.equal(observe().cue,null)
  point(15,.18,.38,.2)
  assert.equal(observe().cue,null)
  point(13,.25,.30);point(15,.15,.18)
  assert.notEqual(observe().cue,'wristOverElbow')
})
