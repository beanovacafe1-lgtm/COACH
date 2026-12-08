import {projectedAngle, type Landmark} from '../../../engines/biomechanics'

export type View = 'front' | 'side'
type Point = Landmark & {z?:number}
export type Frame = {image:Point[];world:Point[];width:number;height:number}

// App heuristics for a single camera. The references guide the cues, not these numeric cutoffs.
export const squatConfig = {
  visibility:.7, frameMargin:.025, standing:157, bending:138, depth:108,
  smoothing:.35, phaseFrames:3, issueFrames:3, kneeGapRatio:.8,
  torsoTilt:55, heelLiftRatio:.09, heelBaselineDrift:.09,
} as const

export const mistakes = {
  knees:{label:'Knees moving inward', cue:'Guide your knees in line with your toes.'},
  lean:{label:'Excessive forward lean', cue:'Lift your chest slightly.'},
  depth:{label:'Shallow squat', cue:'Try a little more depth if it feels comfortable.'},
  heels:{label:'Heels lifting', cue:'Keep your heels grounded.'},
} as const
export type Mistake = keyof typeof mistakes
export type Feedback = Mistake | 'good'
export const cues = {...mistakes, good:{cue:'Nice work. Keep that control.'}}
type Counts = Record<Mistake,number>
type State = {
  angle:number|null; phase:'setup'|'up'|'down'; frames:number; minimum:number; stance:number|null; floor:number|null;
  streak:Counts; flagged:Mistake[]; totals:Counts; reps:number; clean:number; depthVisible:boolean;
  feedback:Feedback|null; joints:number[]; visible:boolean;
}

const emptyCounts = ():Counts => ({knees:0,lean:0,depth:0,heels:0})
export const initialSquat = ():State => ({
  angle:null,phase:'setup',frames:0,minimum:180,stance:null,floor:null,streak:emptyCounts(),flagged:[],
  totals:emptyCounts(),reps:0,clean:0,depthVisible:false,feedback:null,joints:[],visible:false,
})

const sides = [[11,23,25,27,29,31],[12,24,26,28,30,32]] as const
const c = squatConfig

export function inFrame(point?:Point) {
  return !!point && (point.visibility ?? 0)>=c.visibility
    && [point.x,point.y].every(n=>Number.isFinite(n) && n>=c.frameMargin && n<=1-c.frameMargin)
}
function worldAngle(points:Point[], indexes:readonly [number,number,number]) {
  const [a,b,d] = indexes.map(i=>points[i])
  if (![a,b,d].every(p=>p && [p.x,p.y,p.z].every(Number.isFinite))) return null
  const u = [a.x-b.x,a.y-b.y,a.z!-b.z!], v = [d.x-b.x,d.y-b.y,d.z!-b.z!]
  const span = Math.hypot(...u)*Math.hypot(...v)
  return span>0 ? Math.acos(Math.max(-1,Math.min(1,u.reduce((sum,x,i)=>sum+x*v[i],0)/span)))*180/Math.PI : null
}
const mean = (numbers:number[]) => numbers.reduce((sum,n)=>sum+n,0)/numbers.length

export function analyzeSquat(prev:State, frame:Frame, view:View):State {
  const {image,world,width,height} = frame
  const visibleSides = sides.filter(indices=>indices.slice(0,4).every(i=>inFrame(image[i])))
  const best = [...visibleSides].sort((a,b)=>mean(b.slice(0,4).map(i=>image[i].visibility ?? 0))-mean(a.slice(0,4).map(i=>image[i].visibility ?? 0)))[0]
  const tracked = view==='front' ? visibleSides : best ? [best] : []
  const angles = tracked.map(([,h,k,a])=>view==='front' ? worldAngle(world,[h,k,a]) : projectedAngle(image,[h,k,a],width,height,c.visibility))
  if (!best || (view==='front' && tracked.length!==2) || angles.some(angle=>angle===null)) {
    return {...initialSquat(),reps:prev.reps,clean:prev.clean,totals:prev.totals}
  }
  const raw = mean(angles as number[])
  const angle = prev.angle===null ? raw : prev.angle+(raw-prev.angle)*c.smoothing
  const [s,h,k,a,heel,toe] = best
  const kneeGap = Math.abs(image[25]?.x-image[26]?.x)
  const feetVisible = inFrame(image[heel]) && inFrame(image[toe])
  const heelHeight = feetVisible ? image[toe].y-image[heel].y : null
  const footLength = feetVisible ? Math.hypot((image[toe].x-image[heel].x)*width,(image[toe].y-image[heel].y)*height) : 0
  const next:State = {...prev,angle,visible:true,feedback:null,joints:[]}
  const threshold = prev.phase==='up' ? angle<=c.bending : angle>=c.standing
  next.frames = threshold ? prev.frames+1 : 0

  if (prev.phase!=='down' && angle>=c.standing) {
    next.stance = kneeGap>0 ? kneeGap : prev.stance
    next.floor = heelHeight ?? prev.floor
  }
  if (prev.phase==='setup' && next.frames>=c.phaseFrames) return {...next,phase:'up',frames:0}
  if (prev.phase==='up' && next.frames>=c.phaseFrames) {
    next.phase='down'
    next.minimum=angle
    next.frames=0
    next.flagged=[]
    next.streak=emptyCounts()
    next.depthVisible=false
  }
  if (next.phase!=='down') return next
  next.minimum=Math.min(next.minimum,angle)
  next.depthVisible ||= view==='side'

  if (angle<c.standing) {
    const tilt=Math.atan2(Math.abs(image[s].x-image[h].x)*width,(image[h].y-image[s].y)*height)*180/Math.PI
    const detected:Partial<Record<Mistake,number[]>> = {}
    if (view==='front' && next.stance && kneeGap<next.stance*c.kneeGapRatio) detected.knees=[25,26]
    if (view==='side' && tilt>c.torsoTilt) detected.lean=[s,h]
    if (view==='side' && heelHeight!==null && next.floor!==null && footLength>0
      && (heelHeight-next.floor)*height>footLength*c.heelLiftRatio
      && heelHeight*height>footLength*c.heelBaselineDrift) detected.heels=[a,heel,toe]
    next.streak=emptyCounts()
    for (const issue of Object.keys(detected) as Mistake[]) {
      next.streak[issue]=prev.streak[issue]+1
      if (next.streak[issue]<c.issueFrames) continue
      next.joints.push(...detected[issue]!)
      if (!next.flagged.includes(issue)) next.flagged=[...next.flagged,issue]
      next.feedback ??= issue
    }
  }

  if (prev.phase==='down' && next.frames>=c.phaseFrames) {
    const shallow = next.depthVisible && next.minimum>c.depth
    const flags = shallow ? [...next.flagged,'depth' as const] : next.flagged
    const totals={...next.totals}
    for (const issue of flags) totals[issue]++
    return {...next,phase:'up',frames:0,reps:next.reps+1,clean:next.clean+Number(!flags.length),
      totals,feedback:shallow?'depth':flags[0]??'good',joints:shallow?[k]:[]}
  }
  return next
}

