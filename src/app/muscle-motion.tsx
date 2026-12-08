'use client'

import {useEffect, useId, useState} from 'react'
import {exercises, type ExerciseId} from '../engines/exercise'

type Point = readonly [number, number]
// Head, shoulder, hip, knee, ankle, toe, elbow, wrist in a side view.
const poses: Record<ExerciseId, [Point[], Point[]]> = {
  squat: [
    [[139,36],[133,65],[128,119],[131,173],[125,224],[147,228],[160,65],[184,70]],
    [[149,76],[137,103],[104,147],[151,173],[125,224],[147,228],[164,103],[189,105]],
  ],
  curl: [
    [[139,36],[133,65],[128,119],[131,173],[125,224],[147,228],[136,99],[140,132]],
    [[139,36],[133,65],[128,119],[131,173],[125,224],[147,228],[136,99],[154,72]],
  ],
  bench: [
    [[190,136],[168,145],[116,152],[76,183],[78,223],[101,228],[172,112],[176,79]],
    [[190,136],[168,145],[116,152],[76,183],[78,223],[101,228],[142,167],[141,131]],
  ],
  deadlift: [
    [[139,36],[133,65],[128,119],[131,173],[125,224],[147,228],[141,100],[147,135]],
    [[184,90],[158,112],[110,136],[129,177],[125,224],[147,228],[157,148],[155,183]],
  ],
  lunge: [
    [[139,36],[133,65],[128,119],[131,173],[125,224],[147,228],[141,100],[147,135]],
    [[135,81],[130,111],[122,160],[171,172],[166,224],[188,228],[143,142],[146,175]],
  ],
  row: [
    [[181,92],[154,113],[103,133],[114,178],[111,224],[136,228],[156,147],[158,180]],
    [[181,92],[154,113],[103,133],[114,178],[111,224],[136,228],[121,106],[128,140]],
  ],
  pushup: [
    [[192,129],[171,146],[115,170],[68,190],[32,209],[28,227],[174,185],[179,224]],
    [[190,177],[167,191],[110,200],[64,207],[32,216],[28,227],[142,216],[179,224]],
  ],
}

function Muscle({from,to,width,fill}:{from:Point;to:Point;width:number;fill:string}) {
  const dx = to[0]-from[0], dy = to[1]-from[1]
  const length = Math.hypot(dx,dy)
  return <g transform={`translate(${from}) rotate(${Math.atan2(dy,dx)*180/Math.PI}) scale(${length/100} ${width})`}>
    <path d="M -8 0 C -8 -1 18 -1.25 40 -.94 C 64 -.7 84 -.37 106 0 C 83 .42 65 .79 42 .91 C 17 1.05 -8 .76 -8 0Z" fill={fill} stroke="#612d29" strokeWidth="1" vectorEffect="non-scaling-stroke"/>
    <path d="M 0 -.29 Q 27 -1 87 -.15 M 2 .19 Q 34 .72 91 .12 M 10 -.03 Q 36 -.34 79 -.04" fill="none" stroke="#ffd3af" opacity=".52" strokeWidth="1.2" vectorEffect="non-scaling-stroke"/>
  </g>
}

export default function MuscleMotion({exercise}:{exercise:ExerciseId}) {
  const gradient = useId()
  const [phase,setPhase] = useState(0)
  const [playing,setPlaying] = useState(false)
  useEffect(() => {
    if (!playing) return
    let frame = 0
    const start = performance.now()
    function tick(now:number) {
      setPhase((1-Math.cos((now-start)/4300*2*Math.PI))/2)
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  },[playing])
  const [start,end] = poses[exercise]
  const [head,shoulder,hip,knee,ankle,toe,elbow,wrist] = start.map(([x,y],i):Point=>[x+(end[i][0]-x)*phase,y+(end[i][1]-y)*phase])
  const jointType = exercises[exercise].joint
  const [a,joint,b] = jointType === 'knee' ? [hip,knee,ankle] : jointType === 'hip' ? [shoulder,hip,knee] : [shoulder,elbow,wrist]
  const first = Math.atan2(a[1]-joint[1],a[0]-joint[0])
  const last = Math.atan2(b[1]-joint[1],b[0]-joint[0])
  const delta = Math.atan2(Math.sin(last-first),Math.cos(last-first))
  const angle = Math.round(Math.abs(delta)*180/Math.PI)
  const ray = (theta:number,r:number):Point=>[joint[0]+r*Math.cos(theta),joint[1]+r*Math.sin(theta)]
  const rays = `M ${ray(first,35)} L ${joint} L ${ray(last,35)}`
  const arc = `M ${ray(first,23)} A 23 23 0 0 ${Number(delta>0)} ${ray(first+delta,23)}`
  const jointName = jointType === 'knee' ? 'Knee' : jointType === 'hip' ? 'Hip' : 'Elbow'
  const fill = `url(#${gradient})`
  return <div className="muscle-motion">
    <svg viewBox="0 0 280 250" role="img" aria-label={jointName+' angle demonstration on a side-view muscle model'}>
      <defs><linearGradient id={gradient} x1="0%" x2="0%" y1="0%" y2="100%"><stop stopColor="#e88e74"/><stop offset=".35" stopColor="#bb4c3e"/><stop offset=".72" stopColor="#87352e"/><stop offset="1" stopColor="#eca78a"/></linearGradient></defs>
      <path d="M 19 233 H 261" stroke="#63745d" strokeWidth="2"/>
            {exercise === 'bench' && <path d="M 106 156 H 201 M 116 157 V 230 M 190 157 V 230" stroke="#9da790" strokeWidth="6"/>}
      {exercise === 'lunge' && <g opacity=".65"><Muscle from={hip} to={[111-21*phase,174+36*phase]} width={11} fill={fill}/><Muscle from={[111-21*phase,174+36*phase]} to={[115-61*phase,224]} width={8} fill={fill}/></g>}
      <Muscle from={ankle} to={toe} width={5} fill={fill}/>
      <Muscle from={knee} to={ankle} width={9} fill={fill}/>
      <Muscle from={hip} to={knee} width={13} fill={fill}/>
      <Muscle from={shoulder} to={hip} width={16} fill={fill}/>
      <Muscle from={head} to={shoulder} width={7} fill={fill}/>
      <ellipse cx={head[0]} cy={head[1]-6} rx="11" ry="14" fill={fill} stroke="#e8ac91"/>
      <path d={`M ${head[0]+8} ${head[1]-10} l 5 7 -4 2`} fill="#de957c"/>
      <Muscle from={shoulder} to={elbow} width={8} fill={fill}/>
      <Muscle from={elbow} to={wrist} width={6} fill={fill}/>
      <circle cx={wrist[0]} cy={wrist[1]} r="4.5" fill="#e0a08b"/>
      <g fill="none" stroke="#d4ff3f" strokeWidth="1.8" strokeLinecap="round">
        <path d={rays} strokeDasharray="3 3"/><path d={arc}/>
        <circle cx={joint[0]} cy={joint[1]} r="3" fill="#d4ff3f"/>
      </g>
      <rect x="189" y="12" width="83" height="36" rx="8" fill="#26351b" stroke="#d4ff3f"/>
      <text x="230" y="35" textAnchor="middle" fill="#edffbc" fontSize="13" fontWeight="bold">{jointName} {angle}°</text>
    </svg>
    <div className="muscle-motion-controls">
      <button type="button" className="secondary" onClick={()=>setPlaying(!playing)}>{playing?'Pause':'Play demo'}</button>
      <label>Movement phase<input type="range" min="0" max="100" value={Math.round(phase*100)} onChange={event=>{setPlaying(false);setPhase(Number(event.target.value)/100)}}/></label>
    </div>
    <p>{jointType === 'knee' ? 'Knee angle between the thigh and shin.' : jointType === 'hip' ? 'Hip angle between the torso and thigh.' : 'Elbow angle between the upper arm and forearm.'} The value shown is the model’s angle.</p>
  </div>
}


