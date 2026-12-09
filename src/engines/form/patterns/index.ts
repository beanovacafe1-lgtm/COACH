import type {PatternSpec,JointPair} from '../spec'
import type {PatternId} from '../../patternOverrides'

const knee:JointPair=[[23,25,27],[24,26,28]]
const hip:JointPair=[[11,23,25],[12,24,26]]
const elbow:JointPair=[[11,13,15],[12,14,16]]
const shoulder:JointPair=[[23,11,13],[24,12,14]]
const ankle:JointPair=[[25,27,31],[26,28,32]]
const line:JointPair=[[11,23,27],[12,24,28]]
const limits=['Spinal curvature, pressure under your feet, pain, and load on the joints.']
const camera={
  side:'Place the camera around hip height and step back until your head and feet fit. Keep the working side closest to the camera.',
  front:'Face the camera at hip height. Step back until both shoulders, hands, knees, and feet are visible.',
}
function make(id:PatternSpec['id'],landmarks:JointPair,startAngle:number,turnAngle:number,checks:PatternSpec['checks'],options:Partial<PatternSpec>={}):PatternSpec {
  const view=options.recommendedView??'side'
  return {
    id,mode:'reps',analysisLevel:'partial',views:[view],recommendedView:view,cameraGuide:camera[view],
    primary:{landmarks,startAngle,turnAngle,direction:startAngle>turnAngle?'flex':'extend'},
    bilateral:false,requiredLandmarks:[],checks,notChecked:limits,...options,
  }
}

// To add an exercise, map its catalog entry to a pattern or add numeric overrides.
// To add a movement family, add a spec and source mappings; capture and phase logic stay unchanged.
export const patternSpecs:Record<PatternId,PatternSpec>={
  squat:make('squat',knee,157,108,['kneeInward','torsoLean','depthReached','heelLift'],{analysisLevel:'full',views:['side','front']}),
  hinge:make('hinge',hip,155,115,['momentumSwing','tempoTooFast']),
  lunge:make('lunge',knee,155,115,['tempoTooFast']),
  horizontalPush:make('horizontalPush',elbow,150,108,['straightLine','tempoTooFast']),
  verticalPush:make('verticalPush',elbow,115,150,['wristOverElbow','leftRightSymmetry','lateralLean','tempoTooFast'],{recommendedView:'front',views:['front','side']}),
  horizontalPull:make('horizontalPull',elbow,145,105,['tempoTooFast']),
  verticalPull:make('verticalPull',elbow,145,105,['tempoTooFast']),
  elbowFlexion:make('elbowFlexion',elbow,145,100,['upperArmDrift','tempoTooFast']),
  elbowExtension:make('elbowExtension',elbow,105,145,['upperArmDrift','tempoTooFast']),
  lateralRaise:make('lateralRaise',shoulder,22,62,['noElbowBend','tempoTooFast'],{recommendedView:'front'}),
  shrug:make('shrug',shoulder,20,8,[],{recommendedView:'front',analysisLevel:'limited',notChecked:[...limits,'Shoulder elevation is too subtle for a reliable angle count.']}),
  calfRaise:make('calfRaise',ankle,95,118,['tempoTooFast']),
  bridge:make('bridge',hip,130,155,['tempoTooFast']),
  holdPlank:make('holdPlank',line,155,155,['straightLine'],{mode:'hold',holdTargetSeconds:20}),
  holdCarry:make('holdCarry',line,150,150,['lateralLean','shoulderLevel'],{mode:'hold',recommendedView:'front',holdTargetSeconds:20}),
  coreDynamic:make('coreDynamic',hip,115,148,['tempoTooFast']),
}

export const limitedSpec=make('limited',knee,155,120,[],{analysisLevel:'limited',views:['side','front'],notChecked:[...limits,'Exercise-specific technique. Counts are estimates of the joint that is moving most.']})
export const exerciseOverrides:Partial<Record<string,{primary?:Partial<PatternSpec['primary']>;recommendedView?:PatternSpec['recommendedView'];checks?:PatternSpec['checks']}>>={
  'coach:dumbbell-bench-press':{checks:['tempoTooFast']},
  'coach:side-plank':{recommendedView:'front'},
}
export function resolvePattern(key:string,id:PatternId|null,hold?:number):PatternSpec {
  const base=id?patternSpecs[id]:limitedSpec
  const override=exerciseOverrides[key] ?? (id==='horizontalPush'&&/bench|chest-press|floor-press/.test(key)?{checks:['tempoTooFast'] as const}:undefined)
  const view=override?.recommendedView??base.recommendedView
  return {...base,...override,mode:hold?'hold':base.mode,
    primary:{...base.primary,...override?.primary},recommendedView:view,
    views:override?.recommendedView?[view]:base.views,
    cameraGuide:id==='verticalPush'
      ? 'Keep your shoulders, elbows, wrists, and hips in frame, including your hands when you press overhead.'
      : camera[view],
    holdTargetSeconds:hold??base.holdTargetSeconds??(base.mode==='hold'?20:undefined)}
}
export const estimatedJoints=[knee,hip,elbow,shoulder,ankle]

