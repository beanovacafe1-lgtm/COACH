import {analyzeSquat,inFrame,initialSquat,type Mistake} from '../../app/form-check/rules/squatRules'
import {checks,geometry,jointAngle,pressForearmAlignment,type CheckId,type Observations} from './checks'
import {estimatedJoints} from './patterns'
import type {Frame,JointPair,PatternSpec,View} from './spec'

export const analyzerConfig={smooth:.38,stability:3,debounce:3,maxGapMs:450,limitedExcursion:32,limitedReturn:10,holdCountSeconds:1,msPerSecond:1000} as const
const c=analyzerConfig
const squatIssues:Record<Mistake,CheckId>={knees:'kneeInward',lean:'torsoLean',depth:'depthReached',heels:'heelLift'}
export type FormState={
  reps:number;cleanReps:number;holdSeconds:number;bestHoldSeconds:number;score:number|null;
  mistakes:Partial<Record<CheckId,number>>;visible:boolean;joints:number[];cue:CheckId|'good'|null;
  phase:'setup'|'ready'|'return';angle?:number;stability:number;streak:Partial<Record<CheckId,number>>;
  flagged:CheckId[];time?:number;started?:number;baseline?:number;min?:number;max?:number;
  holdMs:number;holdCurrentMs:number;holdBestMs:number;goodHoldMs:number;torso?:number;side?:number;
  movement:({origin:number;distance:number}|null)[];limitedJoint?:number;squat:ReturnType<typeof initialSquat>;
}
export const initialForm=():FormState=>({
  reps:0,cleanReps:0,holdSeconds:0,bestHoldSeconds:0,score:null,mistakes:{},visible:false,joints:[],cue:null,
  phase:'setup',stability:0,streak:{},flagged:[],holdMs:0,holdCurrentMs:0,holdBestMs:0,goodHoldMs:0,movement:[],squat:initialSquat(),
})

const visibleSide=(frame:Frame,landmarks:JointPair,side:number)=>landmarks[side].every(i=>inFrame(frame.image[i]))

export function framing(spec:PatternSpec,frame:Frame,view:View) {
  const primary=spec.analysisLevel==='limited'&&spec.mode==='reps' ? estimatedJoints : [spec.primary.landmarks]
  const sides=[0,1].filter(side=>primary.some(pair=>visibleSide(frame,pair,side)))
  if(!spec.requiredLandmarks.every(i=>inFrame(frame.image[i]))||!sides.length||(spec.bilateral&&sides.length<2)) return 'Move back or add light so the required joints are visible.'
  const p=frame.image
  if([11,12,23,24].every(i=>inFrame(p[i]))) {
    const shoulder=Math.abs(p[11].x-p[12].x)*frame.width
    const body=Math.hypot((p[11].x-p[23].x)*frame.width,(p[11].y-p[23].y)*frame.height)
    if(body>0 && view==='side' && shoulder/body>.82) return 'Turn to the side and keep your working side visible.'
    if(body>0 && view==='front' && shoulder/body<.22) return 'Turn to face the camera.'
  }
  return ''
}

function interrupted(prev:FormState):FormState {
  return {...initialForm(),reps:prev.reps,cleanReps:prev.cleanReps,score:prev.score,mistakes:prev.mistakes,
    holdMs:prev.holdMs,holdBestMs:prev.holdBestMs,goodHoldMs:prev.goodHoldMs,holdSeconds:prev.holdSeconds,bestHoldSeconds:prev.bestHoldSeconds,
    squat:{...initialSquat(),reps:prev.squat.reps,clean:prev.squat.clean,totals:prev.squat.totals}}
}

function repResult(state:FormState,issues:CheckId[],limited:boolean):FormState {
  const mistakes={...state.mistakes}
  for (const id of issues) mistakes[id]=(mistakes[id]??0)+1
  const reps=state.reps+1
  const cleanReps=state.cleanReps+Number(!issues.length&&!limited)
  return {...state,reps,cleanReps,mistakes,score:limited?null:Math.round(100*cleanReps/reps),
    cue:limited?null:issues[0]??'good',phase:'ready',stability:0,flagged:[],streak:{},started:undefined,
    joints:issues.flatMap(id=>checks[id].joints)}
}

export function analyzeForm(spec:PatternSpec,prev:FormState,frame:Frame,view:View,now:number):FormState {
  if(spec.id==='squat'&&spec.mode==='reps'){
    const squat=analyzeSquat(prev.squat,frame,view)
    const mistakes:FormState['mistakes']={}
    for(const key of Object.keys(squatIssues) as Mistake[]) if(squat.totals[key]) mistakes[squatIssues[key]]=squat.totals[key]
    return {...prev,squat,visible:squat.visible,joints:squat.joints,reps:squat.reps,cleanReps:squat.clean,
      mistakes,score:squat.reps?Math.round(100*squat.clean/squat.reps):null,
      cue:squat.feedback&&squat.feedback!=='good'?squatIssues[squat.feedback]:squat.feedback}
  }
  if (framing(spec,frame,view)) return interrupted(prev)
  const past=prev.time!==undefined&&(now<=prev.time||now-prev.time>c.maxGapMs)?interrupted(prev):prev
  const available=[0,1].filter(side=>visibleSide(frame,spec.primary.landmarks,side))
  const side=past.side!==undefined&&available.includes(past.side)?past.side:available[0]??0
  let raw=jointAngle(frame,spec.primary.landmarks[side])
  const state:FormState={...past,time:now,side,visible:true,cue:null,joints:[]}
  const limited=spec.analysisLevel==='limited'
  if (limited&&spec.mode==='reps') {
    const angles=estimatedJoints.map(pair=>jointAngle(frame,pair[side])??jointAngle(frame,pair[1-side]))
    state.movement=angles.map((angle,index)=>{
      if(angle===undefined) return null
      const prior=past.movement[index]
      return prior?{origin:prior.origin,distance:Math.abs(angle-prior.origin)}:{origin:angle,distance:0}
    })
    const best=state.movement.reduce((at,item,index)=>item&&item.distance>(state.movement[at]?.distance??0)?index:at,0)
    const index=past.limitedJoint??best
    const movement=state.movement[index]
    if(!movement) return interrupted(state)
    if(state.phase!=='return'&&movement.distance>=c.limitedExcursion) return {...state,phase:'return',limitedJoint:index}
    return state.phase==='return'&&movement.distance<=c.limitedReturn
      ? {...repResult(state,[],true),limitedJoint:undefined} : state
  }
  if(raw===undefined&&!(limited&&spec.mode==='hold')) return interrupted(state)
  if(spec.bilateral&&available.length===2) {
    const other=jointAngle(frame,spec.primary.landmarks[1-side])
    if(raw!==undefined&&other!==undefined) raw=(raw+other)/2
  }
  const angle=raw===undefined?undefined:past.angle===undefined?raw:past.angle+(raw-past.angle)*c.smooth
  state.angle=angle
  const observation=geometry(frame,side,view==='front')
  const pressAlignment=spec.id==='verticalPush'?pressForearmAlignment(frame,side,view==='front'):null
  if(pressAlignment) observation.wrist=pressAlignment.tilt
  observation.swing=observation.torso!==undefined&&past.torso!==undefined?Math.abs(observation.torso-past.torso):undefined
  state.torso=observation.torso
  const live:CheckId[]=spec.checks.filter(id=>checks[id].fails(observation))
  state.streak={}
  for(const issue of live) state.streak[issue]=(past.streak[issue]??0)+1
  const flagged=live.filter(id=>(state.streak[id]??0)>=c.debounce)
  state.cue=flagged[0]??null
  state.joints=state.cue==='wristOverElbow'&&pressAlignment
    ? pressAlignment.joints
    : flagged.flatMap(id=>checks[id].joints)

  if(spec.mode==='hold') {
    if (!limited && (angle??0)<spec.primary.startAngle) {
      return {...state,holdCurrentMs:0,phase:'setup'}
    }
    const elapsed=past.phase==='ready'&&past.time!==undefined?now-past.time:0
    state.phase='ready'
    state.holdMs+=elapsed
    state.holdCurrentMs+=elapsed
    state.holdBestMs=Math.max(state.holdBestMs,state.holdCurrentMs)
    state.holdSeconds=Math.floor(state.holdMs/c.msPerSecond)
    state.bestHoldSeconds=Math.floor(state.holdBestMs/c.msPerSecond)
    state.goodHoldMs+=flagged.length?0:elapsed
    state.score=limited||!state.holdMs?null:Math.round(100*state.goodHoldMs/state.holdMs)
    if(state.holdSeconds!==past.holdSeconds&&state.holdSeconds%c.holdCountSeconds===0&&flagged.length) {
      state.mistakes={...state.mistakes}
      for(const id of flagged) state.mistakes[id]=(state.mistakes[id]??0)+1
    }
    return state
  }
  if(angle===undefined) return state
  const p=spec.primary
  const atStart=p.direction==='flex'?angle>=p.startAngle:angle<=p.startAngle
  const atTurn=p.direction==='flex'?angle<=p.turnAngle:angle>=p.turnAngle
  const hit=state.phase==='ready'?atTurn:atStart
  state.stability=hit?past.stability+1:0
  if(state.phase==='setup'&&state.stability>=c.stability) return {...state,phase:'ready',stability:0,baseline:angle,min:angle,max:angle}
  if(state.phase==='setup') return state
  state.min=Math.min(past.min??angle,angle)
  state.max=Math.max(past.max??angle,angle)
  state.started=past.started??(!atStart?now:undefined)
  state.flagged=[...new Set([...past.flagged,...flagged])]
  if(state.phase==='ready'&&state.stability>=c.stability) return {...state,phase:'return',stability:0}
  if(state.phase==='return'&&state.stability>=c.stability) {
    const finish:Observations={range:state.max-state.min,endAngle:angle,angle:state.min,repMs:now-(state.started??now)}
    const final=[...new Set([...state.flagged,...spec.checks.filter(id=>checks[id].fails(finish))])]
    return {...repResult(state,final,limited),min:angle,max:angle,baseline:angle}
  }
  return state
}
