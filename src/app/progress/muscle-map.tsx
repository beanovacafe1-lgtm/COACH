'use client'

import {useEffect,useState} from 'react'
import type {CatalogEntry} from '../../engines/catalog'
import {muscles,type Muscle} from '../../engines/learning'
import type {MuscleWeek} from '../../engines/weakPoints'

type Region=readonly [x:number,y:number,rx:number,ry:number,rotation?:number]
const regions:Record<Muscle,readonly Region[]>={
  chest:[[262,187,31,23,12],[338,187,31,23,-12]], shoulders:[[216,173,19,25,27],[385,173,19,25,-27],[806,173,17,23,32],[990,173,17,23,-32]],
  biceps:[[213,230,13,34,16],[388,230,13,34,-16]],triceps:[[804,226,15,36,14],[992,226,15,36,-14]],
  forearms:[[175,320,11,37,21],[425,320,11,37,-21]],abs:[[300,262,30,46]],obliques:[[251,279,12,38,-5],[351,279,12,38,5]],
  quads:[[251,430,23,72,-7],[350,430,23,72,7]],calves:[[849,584,22,50],[947,584,22,50]],
  traps:[[898,162,25,51]],lats:[[852,245,22,41,-25],[946,245,22,41,25]],
  lowerBack:[[899,295,23,37]],glutes:[[863,367,26,36],[931,367,26,36]],
  hamstrings:[[853,459,23,53],[944,459,23,53]],adductors:[[281,392,12,35,-14],[320,392,12,35,14]],
}

export default function TrainingMuscleMap({usage}:{usage:Record<Muscle,MuscleWeek>|undefined}) {
  const [selected,setSelected]=useState<Muscle>('chest')
  const [loaded,setLoaded]=useState<{muscle:Muscle;entries:CatalogEntry[]}|null>(null)
  useEffect(()=>{
    const abort=new AbortController()
    fetch('/api/exercises/catalog?muscle='+selected,{signal:abort.signal}).then(async response=>{
      if(!response.ok)return
      const {entries}=await response.json() as {entries:CatalogEntry[]}
      if(!abort.signal.aborted)setLoaded({muscle:selected,entries:entries.slice(0,10)})
    }).catch(()=>{})
    return()=>abort.abort()
  },[selected])
  const entries=loaded?.muscle===selected?loaded.entries:[]
  const keys=Object.keys(muscles) as Muscle[]
  const max=Math.max(1,...keys.map(key=>usage?.[key].volume??0))
  const value=usage?.[selected]
  return <div className="progress-grid">
    <section className="panel">
      <h2>Weekly muscle map</h2>
      <svg viewBox="0 0 1200 800" className="training-muscle-map" aria-label="Front and back training muscle map">
        <image href="/muscle-anatomy.webp" width="1200" height="800"/>
        {keys.map(key=>{
          const activity=usage?.[key]
          const fill=activity?.neglected?'#ffc455':activity?.sets?'#b9f334':'#697581'
          const opacity=activity?.sets? .35+.55*(activity.volume/max):.45
          return <g key={key} role="button" tabIndex={0} aria-label={muscles[key]} aria-pressed={selected===key}
            onClick={()=>setSelected(key)} onKeyDown={event=>{if(event.key==='Enter'||event.key===' '){event.preventDefault();setSelected(key)}}}>
            <title>{muscles[key]}</title>
            {regions[key].map(([x,y,rx,ry,rotation=0])=><ellipse key={x+':'+y} cx={x} cy={y} rx={rx} ry={ry}
              transform={'rotate('+rotation+' '+x+' '+y+')'} fill={fill} fillOpacity={opacity} stroke={selected===key?'white':fill} strokeWidth={selected===key?5:2}/>)}
          </g>
        })}
      </svg>
      <label>Muscle <select value={selected} onChange={event=>setSelected(event.target.value as Muscle)}>{keys.map(key=><option value={key} key={key}>{muscles[key]}</option>)}</select></label>
      <p>Green: trained · Amber: no sets this week. Primary muscles receive full credit, secondary muscles half credit.</p>
    </section>
    <section className="panel">
      <h2>{muscles[selected]}</h2>
      <p>Last trained {value?.lastDate??'—'}</p>
      <p>This week: {value?.sets??0} adjusted sets · {(value?.volume??0).toFixed(1)} kg × reps</p>
      <h3>Exercises</h3>
      {entries.length?<ul>{entries.map(entry=><li key={entry.key}><a href={'/?exercise='+encodeURIComponent(entry.key)+'&name='+encodeURIComponent(entry.name)+'#learning'}>{entry.name}</a></li>)}</ul>:<p>{loaded?.muscle===selected?'No linked exercises.':'Loading exercises…'}</p>}
    </section>
  </div>
}

