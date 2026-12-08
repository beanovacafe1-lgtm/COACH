'use client'

import type {LegacyPlan,PlanV2} from '../../engines/planner'

const weekdays=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday']

export default function PlanView({plan,version}:{plan:LegacyPlan|PlanV2;version:number}) {
  if (version===2) {
    const updated=plan as PlanV2
    return <><h3>{updated.title}</h3>{updated.days.map((day,index)=><details key={day.weekday} open={index===0}>
      <summary>{weekdays[day.weekday]} · {day.focus}</summary>
      <ul>{day.exercises.map(item=><li key={item.key}>
        <a href={'/?exercise='+encodeURIComponent(item.key)+'&name='+encodeURIComponent(item.name)+'#learning'}>{item.name}</a>
        {' · '+item.sets+' sets · '+(item.holdSeconds?item.holdSeconds+' seconds':item.reps+' reps')+' · '+item.restSeconds+' seconds rest'}
      </li>)}</ul>
      {day.notes && <p>{day.notes}</p>}
    </details>)}<p>{updated.deloadNote}</p></>
  }
  const legacy=plan as LegacyPlan
  return <><h3>{legacy.title}</h3>{legacy.days.map((day,index)=><details key={index} open={index===0}>
    <summary>Day {index+1} · {day.name}</summary>
    <ul>{day.exercises.map((exercise,i)=><li key={i}>{exercise.name} · {exercise.sets} sets · {exercise.target}</li>)}</ul>
  </details>)}</>
}

