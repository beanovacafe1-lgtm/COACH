import {projectedAngle} from '../biomechanics'
import {inFrame} from '../../app/form-check/rules/squatRules'
import type {Frame} from './spec'

export const checkConfig={
  depth:110,range:35,lockout:145,torso:55,line:155,kneeRatio:.78,heelRatio:.14,elbowFlare:65,
  armDrift:32,shrugRatio:.25,swing:16,symmetry:22,levelRatio:.18,lateral:16,wrist:23,
  limb:150,hip:155,fastMs:550,noElbow:145,pressBentMin:65,pressBentMax:130,
} as const
export type Observations = {
  angle?:number;range?:number;endAngle?:number;torso?:number;line?:number;kneeRatio?:number;heelLift?:number;
  flare?:number;armDrift?:number;shrug?:number;swing?:number;asymmetry?:number;hipLevel?:number;
  shoulderLevel?:number;lateral?:number;wrist?:number;limb?:number;hip?:number;repMs?:number;elbow?:number;
}
const c=checkConfig
const over=(value:number|undefined,threshold:number)=>value!==undefined&&value>threshold
const under=(value:number|undefined,threshold:number)=>value!==undefined&&value<threshold

export const checks={
  depthReached:{cue:'Lower a little further if it feels comfortable.',joints:[25,26],fails:(m:Observations)=>over(m.angle,c.depth)},
  rangeOfMotion:{cue:'Use a little more of your comfortable range.',joints:[],fails:(m:Observations)=>under(m.range,c.range)},
  lockout:{cue:'Complete the return with control.',joints:[13,14],fails:(m:Observations)=>under(m.endAngle,c.lockout)},
  torsoLean:{cue:'Lift your chest slightly.',joints:[11,12,23,24],fails:(m:Observations)=>over(m.torso,c.torso)},
  straightLine:{cue:'Bring your hips back in line with your shoulders and feet.',joints:[23,24],fails:(m:Observations)=>under(m.line,c.line)},
  kneeInward:{cue:'Guide your knees in line with your toes.',joints:[25,26],fails:(m:Observations)=>under(m.kneeRatio,c.kneeRatio)},
  heelLift:{cue:'Keep your heels grounded.',joints:[29,30],fails:(m:Observations)=>over(m.heelLift,c.heelRatio)},
  elbowFlare:{cue:'Bring your upper arms a little closer to your sides.',joints:[13,14],fails:(m:Observations)=>over(m.flare,c.elbowFlare)},
  upperArmDrift:{cue:'Keep your upper arm steady.',joints:[13,14],fails:(m:Observations)=>over(m.armDrift,c.armDrift)},
  shoulderShrug:{cue:'Let your shoulders settle away from your ears.',joints:[11,12],fails:(m:Observations)=>under(m.shrug,c.shrugRatio)},
  momentumSwing:{cue:'Keep your torso steady and move more slowly.',joints:[11,12,23,24],fails:(m:Observations)=>over(m.swing,c.swing)},
  leftRightSymmetry:{cue:'Move both sides at a similar pace.',joints:[13,14],fails:(m:Observations)=>over(m.asymmetry,c.symmetry)},
  hipLevel:{cue:'Keep your hips level.',joints:[23,24],fails:(m:Observations)=>over(m.hipLevel,c.levelRatio)},
  shoulderLevel:{cue:'Keep your shoulders level.',joints:[11,12],fails:(m:Observations)=>over(m.shoulderLevel,c.levelRatio)},
  lateralLean:{cue:'Keep your torso centered.',joints:[11,12,23,24],fails:(m:Observations)=>over(m.lateral,c.lateral)},
  wristOverElbow:{cue:'Keep your wrists stacked over your elbows.',joints:[13,14,15,16],fails:(m:Observations)=>over(m.wrist,c.wrist)},
  limbExtension:{cue:'Reach a little farther while keeping control.',joints:[15,16],fails:(m:Observations)=>under(m.limb,c.limb)},
  hipExtension:{cue:'Finish by straightening your hips without leaning back.',joints:[23,24],fails:(m:Observations)=>under(m.hip,c.hip)},
  tempoTooFast:{cue:'Slow down the next rep.',joints:[],fails:(m:Observations)=>under(m.repMs,c.fastMs)},
  noElbowBend:{cue:'Keep a soft, steady bend in your elbows.',joints:[13,14],fails:(m:Observations)=>under(m.elbow,c.noElbow)},
} as const
export type CheckId=keyof typeof checks

export function jointAngle(frame:Frame,indexes:readonly [number,number,number]) {
  return indexes.every(i=>inFrame(frame.image[i]))?projectedAngle(frame.image,indexes,frame.width,frame.height,.7)??undefined:undefined
}

export function pressForearmAlignment(frame:Frame,side:number,front:boolean) {
  const joints:number[]=[]
  let tilt:number|undefined
  // Compare projected forearms while lowering or pressing from a bent elbow.
  // At lockout, when the arm leaves the frame, or if the wrist is below the elbow,
  // the bent-arm setup cue is not supported by the image.
  for(const index of front?[0,1]:[side]) {
    const elbow=13+index
    const wrist=15+index
    const bend=jointAngle(frame,[11+index,elbow,wrist])
    if(bend===undefined||bend<c.pressBentMin||bend>c.pressBentMax) continue
    const points=frame.image
    if(points[wrist].y>points[11+index].y) continue
    const rise=(points[elbow].y-points[wrist].y)*frame.height
    if(rise<=0) continue
    const offset=Math.abs(points[wrist].x-points[elbow].x)*frame.width
    const angle=Math.atan2(offset,rise)*180/Math.PI
    tilt=Math.max(tilt??0,angle)
    if(checks.wristOverElbow.fails({wrist:angle})) joints.push(elbow,wrist)
  }
  return {tilt,joints}
}

export function geometry(frame:Frame,side:number,front:boolean):Observations {
  const {image:p,width:w,height:h}=frame
  const s=11+side,e=13+side,r=15+side,i=23+side,k=25+side,a=27+side,heel=29+side,toe=31+side
  const dx=(x:number,y:number)=>(p[x].x-p[y].x)*w
  const dy=(x:number,y:number)=>(p[x].y-p[y].y)*h
  const visible=(...indices:number[])=>indices.every(index=>inFrame(p[index]))
  const degrees=(x:number,y:number)=>Math.atan2(Math.abs(x),Math.abs(y))*180/Math.PI
  const ratio=(value:number,span:number)=>Math.abs(span)>1 ? value/Math.abs(span) : undefined
  const torso=visible(s,i)?degrees(dx(s,i),dy(s,i)):undefined
  const elbow=jointAngle(frame,[s,e,r])
  const other=jointAngle(frame,[12-side,14-side,16-side])
  const hip=jointAngle(frame,[s,i,k])
  return {
    torso,elbow,hip,limb:elbow,line:jointAngle(frame,[s,i,a]),
    flare:front&&visible(s,e)?degrees(dx(s,e),dy(s,e)):undefined,
    armDrift:visible(s,e)?degrees(dx(s,e),dy(s,e)):undefined,
    asymmetry:front&&elbow!==undefined&&other!==undefined?Math.abs(elbow-other):undefined,
    lateral:front?torso:undefined,
    shoulderLevel:front&&visible(11,12)?ratio(Math.abs(dy(11,12)),dx(11,12)):undefined,
    hipLevel:front&&visible(23,24)?ratio(Math.abs(dy(23,24)),dx(23,24)):undefined,
    wrist:visible(e,r)?degrees(dx(e,r),dy(e,r)):undefined,
    kneeRatio:front&&visible(25,26,27,28)?ratio(Math.abs(dx(25,26)),dx(27,28)):undefined,
    heelLift:!front&&visible(heel,toe)?ratio(dy(toe,heel),Math.hypot(dx(heel,toe),dy(heel,toe))):undefined,
    shrug:visible(s,i,7+side)?ratio(Math.abs(dy(s,7+side)),dy(i,s)):undefined,
  }
}
