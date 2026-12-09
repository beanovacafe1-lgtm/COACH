'use client'

import {useEffect,useState} from 'react'
import {lessons} from '../engines/learning'
import {normalizeExerciseName as normalize,repDB,repDBImage} from '../engines/repdb'
import type {ExerciseId} from '../engines/exercise'
import PushUpAnatomy from './push-up-anatomy'

type ExerciseMedia = {image:string;steps:string[]}
type Illustration = {start?:string;end?:string;steps:string[];tips:string[]}
const aliases:Record<string,string[]> = {
  squat:['bodyweight squat','air squat','bodyweight full squat'],
  bodyweightsquat:['squat','air squat','bodyweight full squat'],
  pushup:['push up','push-up','push-ups'],
  bicepscurl:['dumbbell curl','dumbbell biceps curl','dumbbell bicep curl'],
}

export default function ExerciseDemo({name,exercise,fallbackDescription}:{name:string;exercise:ExerciseId|'';fallbackDescription?:string}) {
  const [animated,setAnimated] = useState<{name:string;data:ExerciseMedia|null}|null>(null)
  const [illustrated,setIllustrated] = useState<{name:string;data:Illustration|null}|null>(null)
  const [peak,setPeak] = useState(false)
  const [failedImages,setFailedImages] = useState<string[]>([])
  useEffect(()=>{
    if (!name) return
    const controller = new AbortController()
    fetch('/api/exercises/exercisedb?name='+encodeURIComponent(name),{signal:controller.signal})
      .then(async response=>response.ok ? (await response.json()).exercise as ExerciseMedia|null : null)
      .catch(()=>null).then(data=>{
        if (!controller.signal.aborted) setAnimated({name,data})
      })
    const names = [name,...aliases[normalize(name)] ?? []].map(normalize)
    repDB().then(items=>{
      const item = names.map(candidate=>items.find(item=>normalize(item.name_en)===candidate)).find(Boolean)
      if (!item) return null
      const flat = item.images?.flat
      return {start:repDBImage(flat?.start ?? flat?.main),end:repDBImage(flat?.peak),steps:item.instructions_en ?? [],tips:item.tips_en ?? []}
    }).catch(()=>null).then(data=>{
      if (!controller.signal.aborted) setIllustrated({name,data})
    })
    return ()=>controller.abort()
  },[name])

  const motion = animated?.name === name ? animated.data : null
  const still = illustrated?.name === name ? illustrated.data : null
  const start = still?.start && !failedImages.includes(still.start) ? still.start : undefined
  const end = still?.end && !failedImages.includes(still.end) ? still.end : undefined
  const pose = (peak ? end ?? start : start ?? end)
  const local = lessons.find(item=>normalize(item.name)===normalize(name) || (exercise && item.coaching===exercise))
  const steps = local?.steps ?? (still?.steps.length ? still.steps : motion?.steps) ?? []
  const tips = still?.tips ?? []
  const ready = animated?.name === name && illustrated?.name === name

  return <section className="exercise-demo" aria-label="Exercise demonstration">
    <h3>Exercise demo</h3>
    {!name && <p>Choose an exercise to see its demonstration.</p>}
    {name && <strong>{name}</strong>}
    {/* eslint-disable-next-line @next/next/no-img-element -- Provider assets are displayed at their published URL. */}
    {motion && <img className="catalog-exercise-media" src={motion.image} alt={name+' animated demonstration'} onError={()=>setAnimated({name,data:null})}/>}
    {/* eslint-disable-next-line @next/next/no-img-element -- Provider assets are displayed at their published URL. */}
    {!motion && pose && <img key={pose} className="catalog-exercise-media" src={pose} alt={name+(pose===start ? ' start position' : ' end position')} onError={()=>setFailedImages(images=>[...images,pose])}/>}
    {!motion && start && end && start!==end && <div className="catalog-exercise-phases">
      <button type="button" className="secondary" aria-pressed={!peak} onClick={()=>setPeak(false)}>Start position</button>
      <button type="button" className="secondary" aria-pressed={peak} onClick={()=>setPeak(true)}>End position</button>
    </div>}
    {ready && !motion && !pose && exercise==='pushup' && <PushUpAnatomy/>}
    {name && !motion && !pose && (!ready || exercise!=='pushup') && <p role="status">{ready?'No visual demonstration is available.':'Looking up the exercise…'}</p>}
    {(steps.length>0 || tips.length>0 || exercise==='squat' || fallbackDescription) && <details className="exercise-guide" open>
      <summary>How to perform</summary>
      <div className="exercise-guide-content">
        {steps.length>0 && <ol>{steps.map((step,index)=><li key={index}>{step}</li>)}</ol>}
        {!steps.length && fallbackDescription && <p className="exercise-description">{fallbackDescription}</p>}
        {exercise==='squat' && <p className="exercise-angle-note"><strong>Knee angle</strong> The angle between your thigh and shin gets smaller as you lower and opens as you stand.</p>}
        {tips.length>0 && <div className="exercise-guide-tips"><h4>Form tips</h4><ul>{tips.map((tip,index)=><li key={index}>{tip}</li>)}</ul></div>}
      </div>
    </details>}
    {motion && <small className="exercise-demo-credit">Animation by <a href="https://oss.exercisedb.dev/docs">ExerciseDB by AscendAPI</a></small>}
  </section>
}
