'use client'

import { useEffect, useRef, useState } from 'react'
import { Dumbbell } from 'lucide-react'
import ExerciseDemo from './exercise-demo'
import SportsSearch from './sports-search'
import dynamic from 'next/dynamic'
import { accountClient, useAccountSession } from '../engines/account'
const MuscleViewer = dynamic(() => import('./muscle-viewer'), {ssr:false, loading:() => <p role='status'>Loading 3D viewer...</p>})
import { lessons, muscles, type Muscle } from '../engines/learning'
import type { ExerciseId } from '../engines/exercise'
import type {CatalogEntry} from '../engines/catalog'

type WgerCard = {id:number|string;source?:string;name:string;description:string;equipment:string;primary:boolean;author:string;license:string;licenseUrl:string}
type WgerResult = {muscle:Muscle;status:'ready'|'error';results:WgerCard[];supported:boolean}

function FormCheckLink({exerciseKey,name}:{exerciseKey:string;name:string}) {
  const query=new URLSearchParams({exercise:exerciseKey,name})
  return <a className="secondary form-check-link" href={'/form-check?'+query}>Check my form</a>
}

export default function Learning({onPick}:{onPick:(name:string,id?:ExerciseId)=>void}) {
  const session = useAccountSession()
  const owner = session?.user.id
  const [favorites,setFavorites] = useState<{owner:string;keys:string[]}|null>(null)
  const [favoriteNotice,setFavoriteNotice] = useState('')
  const [savingFavorite,setSavingFavorite] = useState<string|null>(null)
  const savedKeys = favorites?.owner === owner ? favorites?.keys ?? [] : []

  useEffect(() => {
    if (!accountClient || !owner) return
    let active = true
    accountClient.from('coach_favorites').select('exercise_key').then(({data,error}) => {
      if (!active) return
      if (error) setFavoriteNotice('Could not load favorites.')
      else setFavorites({owner,keys:data.map(row => row.exercise_key)})
    })
    return () => {active = false}
  },[owner])

  async function toggleFavorite(key:string,name:string) {
    if (!accountClient || !owner || savingFavorite) return
    setSavingFavorite(key)
    const saved = savedKeys.includes(key)
    const result = saved
      ? await accountClient.from('coach_favorites').delete().eq('user_id',owner).eq('exercise_key',key)
      : await accountClient.from('coach_favorites').insert({user_id:owner,exercise_key:key,name:name.slice(0,200)})
    setSavingFavorite(null)
    if (result.error) setFavoriteNotice('Could not update favorites.')
    else {
      setFavorites({owner,keys:saved ? savedKeys.filter(item => item !== key) : [...savedKeys,key]})
      setFavoriteNotice(saved ? 'Removed from favorites.' : 'Added to favorites.')
    }
  }

  function favoriteButton(key:string,name:string) {
    if (!session) return null
    return <button type="button" className="secondary favorite-button" aria-pressed={savedKeys.includes(key)} disabled={!!savingFavorite} onClick={() => void toggleFavorite(key,name)}>
      {savedKeys.includes(key) ? 'Remove favorite' : 'Save favorite'}
    </button>
  }

  const [linked,setLinked]=useState<CatalogEntry|null>(null)
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search)
    const key=params.get('exercise')
    const name=params.get('name')
    if(!key||!name) return
    const abort=new AbortController()
    fetch('/api/exercises/catalog?q='+encodeURIComponent(name),{signal:abort.signal})
      .then(async response=>{
        if (!response.ok) return
        const {entries}=await response.json() as {entries:CatalogEntry[]}
        const entry=entries.find(item=>item.key===key)
        if (entry&&!abort.signal.aborted) setLinked(entry)
      }).catch(()=>{})
    return ()=>abort.abort()
  },[])

  const [selected, setSelected] = useState<Muscle|null>('chest')
  const [activeExercise, setActiveExercise] = useState<string|null>(null)
  const libraryHeading=useRef<HTMLHeadingElement>(null)
  const detailHeading=useRef<HTMLHeadingElement>(null)
  const shelfButtons=useRef(new Map<string, HTMLButtonElement>())
  const [selectionRevision, setSelectionRevision] = useState(0)
  const [catalog, setCatalog] = useState<WgerResult|null>(null)
  const [retry, setRetry] = useState(0)
  const current = catalog?.muscle === selected ? catalog : null

  useEffect(() => {
    if (!selected) return
    const controller = new AbortController()
    const query = '?muscle=' + encodeURIComponent(selected)
    const fromWger = fetch('/api/exercises/wger'+query,{signal:controller.signal}).then(async response=>{
      if (!response.ok) throw Error('Exercises unavailable')
      const data = await response.json() as {results:WgerCard[]}
      return data.results
    })
    const fromRepDB = fetch('/api/exercises/catalog'+query,{signal:controller.signal}).then(async response=>{
      if (!response.ok) throw Error('Catalog unavailable')
      const {entries}=await response.json() as {entries:CatalogEntry[]}
      return entries.filter(item=>item.source.id==='repdb').map(item=>({
        id:item.key.slice('repdb:'.length),name:item.name,equipment:item.equipmentLabel,description:item.steps.join('\n'),
        source:'repdb',primary:item.muscles.primary.includes(selected),author:'',license:item.source.license,licenseUrl:item.source.licenseUrl ?? '',
      })).sort((a,b)=>Number(b.primary)-Number(a.primary))
    })
    void Promise.allSettled([fromRepDB,fromWger]).then(responses=>{
      if (controller.signal.aborted) return
      const results = responses.flatMap(result=>result.status==='fulfilled'?result.value:[])
      setCatalog({muscle:selected,status:responses.every(result=>result.status==='rejected')?'error':'ready',results,supported:true})
    })
    return () => controller.abort()
  },[selected,retry])

  const matches = selected ? lessons.filter(lesson => lesson.targets.includes(selected)) : []

  const normalize = (name:string) => name.toLowerCase().replace(/[^a-z0-9]/g,'').replace(/^bodyweight/,'')
  const currentNames = new Set(matches.map(lesson => normalize(lesson.name)))
  const additional = (current?.results ?? []).filter(exercise => {
    const key = normalize(exercise.name)
    if (currentNames.has(key)) return false
    currentNames.add(key)
    return true
  })

  const library = [
    ...matches.map(({name,equipment,targets,steps,coaching}) => ({
      key:'coach:'+normalize(name), name, equipment, coaching,
      description:steps.join('\n'), targets:targets.map(id=>muscles[id]).join(', '),
      formKey:'coach:'+name.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,''),
    })),
    ...additional.map(exercise=>({
      key:(exercise.source ?? 'wger')+':'+exercise.id, name:exercise.name, equipment:exercise.equipment,
      coaching:undefined, description:exercise.description, targets:exercise.primary?'Primary muscle':'Secondary muscle',
      formKey:exercise.source==='repdb'?'repdb:'+exercise.id:undefined,
      source:exercise.source==='repdb'?undefined:exercise,
    })),
  ]
  const index=library.findIndex(item=>item.key===activeExercise)
  const active=library[index]

  function chooseMuscle(muscle:Muscle|null, fromButton=false) {
    setActiveExercise(null)
    setSelected(muscle)
    if (fromButton) setSelectionRevision(value=>value+1)
    if (muscle && window.matchMedia('(max-width: 850px)').matches) {
      requestAnimationFrame(()=>libraryHeading.current?.scrollIntoView({block:'start'}))
    }
  }

  function openExercise(key:string) {
    setActiveExercise(key)
    requestAnimationFrame(()=>detailHeading.current?.focus())
  }

  function closeExercise(key:string) {
    setActiveExercise(null)
    requestAnimationFrame(()=>shelfButtons.current.get(key)?.focus())
  }

  return <>
    <section className="intro"><h1>Learning</h1><p>Choose a muscle to find exercises and learn how to do them.</p></section>
    {linked && <section className="panel" aria-label="Linked exercise">
      <h2>{linked.name}</h2><p>{linked.equipmentLabel}</p>
      <ol>{linked.steps.map((step,index)=><li key={index}>{step}</li>)}</ol>
      <p>{linked.safetyNote}</p>
      {linked.source.id!=='repdb' && <a href={linked.source.url}>{linked.source.name}</a>}
      <div className="actions lesson-actions"><button type="button" onClick={()=>onPick(linked.name)}>Select exercise</button><FormCheckLink exerciseKey={linked.key} name={linked.name}/></div>
    </section>}
    <div className="workspace learning-workspace">
      <section className="panel" aria-label="Muscle picker">
        <h2>Muscle map</h2>
        <MuscleViewer selected={selected} onSelect={chooseMuscle} selectionRevision={selectionRevision}/>
        <div className="muscle-options" aria-label="Muscle groups">
          {(Object.keys(muscles) as Muscle[]).map(id => <button key={id} type="button" className="secondary" aria-pressed={selected === id} onClick={() => chooseMuscle(id,true)}>{muscles[id]}</button>)}
        </div>
      </section>
      <section className="panel" aria-label="Exercises for the selected muscle">
        <h2 ref={libraryHeading} className="gym-library-heading" aria-live="polite">{selected ? <>{muscles[selected]} exercises <span className="lesson-count">· {library.length}</span></> : 'Exercises'}</h2>
        {!selected && <p>No exercises are linked to this selection. Choose a muscle group to browse its exercises.</p>}
        {favoriteNotice && session && <p role="status">{favoriteNotice}</p>}
        {active ? <article className="gym-exercise-detail" key={active.key}>
          <button type="button" className="secondary" onClick={()=>closeExercise(active.key)}>← Back to exercises</button>
          <h3 ref={detailHeading} tabIndex={-1}>{active.name}</h3>
          <p>{[active.equipment,active.targets].filter(Boolean).join(' · ')}</p>
          <ExerciseDemo name={active.name} exercise={active.coaching ?? ''} fallbackDescription={active.description}/>
          {'source' in active && active.source && <p className="exercise-source">
            <a href={`https://wger.de/api/v2/exerciseinfo/${active.source.id}/`}>wger source</a>
            {active.source.author && <> · {active.source.author}</>}
            {active.source.licenseUrl && <> · <a href={active.source.licenseUrl}>{active.source.license || 'License'}</a></>}
          </p>}
          <div className="actions lesson-actions">
            <button type="button" onClick={()=>onPick(active.name,active.coaching)}>Select exercise</button>
            {favoriteButton(active.key,active.name)}
            {active.formKey && <FormCheckLink exerciseKey={active.formKey} name={active.name}/>}
          </div>
          <nav className="gym-exercise-pagination" aria-label="Browse exercises">
            <button type="button" className="secondary" disabled={index===0} onClick={()=>openExercise(library[index-1].key)}>← Previous</button>
            <button type="button" className="secondary" disabled={index===library.length-1} onClick={()=>openExercise(library[index+1].key)}>Next →</button>
          </nav>
        </article> : selected && library.length>0 && <ul key={selected} className="gym-library" aria-label={muscles[selected]+' exercise library'}>
          {library.map((item,index)=><li key={item.key} style={{animationDelay:Math.min(index,8)*45+'ms'}}>
            <button type="button" ref={node=>{if(node) shelfButtons.current.set(item.key,node);else shelfButtons.current.delete(item.key)}} onClick={()=>openExercise(item.key)}>
              <span className="gym-shelf-icon"><Dumbbell aria-hidden="true" size={26}/></span>
              <strong>{item.name}</strong>
              {item.equipment && <small>{item.equipment}</small>}
            </button>
          </li>)}
        </ul>}
        {selected && !current && <p className="exercise-list-status" role="status">Loading more exercises…</p>}
        {current?.status === 'error' && <div className="exercise-list-status"><p>More exercises are temporarily unavailable.</p><button type="button" className="secondary" onClick={() => {setCatalog(null);setRetry(value => value+1)}}>Retry</button></div>}
        {selected && current?.status === 'ready' && matches.length + additional.length === 0 && <p>No exercises found for this muscle.</p>}
      </section>
    </div>
    <SportsSearch/>
    <footer className="exercise-list-status">
      <small><a href="https://repdb.co/">Exercise data by RepDB (repdb.co)</a> · <a href="https://github.com/RepDB/exercise-dataset/blob/main/LICENSE-DATA.md">RepDB Free Tier License</a> · <a href="https://github.com/Charleeh/ecorche/blob/320805e06aee51e2e6f6b22533eb2a59d43f2d4d/ATTRIBUTION.md">Écorché by Charleeh</a> · Based on BodyParts3D and Z-Anatomy · <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></small>
    </footer>
  </>
}












