import type {Metadata} from 'next'
import FormCheck from './form-check'
import TrainingHeader from '../training-header'
import CatalogCoach from '../coach/catalog-coach'
import ExerciseCoach from '../coach/exercise-coach'
import InjuryNotice from '../injury-notice'
import {curatedCatalog,loadCatalog} from '../../engines/catalog'
import './form-check.css'

export const metadata:Metadata = {
  title:'Form Check · Spotter',
  description:'Real-time browser-based exercise form feedback.',
}

export default async function FormCheckPage({searchParams}:{searchParams:Promise<{exercise?:string|string[];name?:string|string[]}>}) {
  const query=await searchParams
  const key=typeof query.exercise==='string' ? query.exercise : ''
  if(!key) return <FormCheck/>
  const entry=curatedCatalog.find(item=>item.key===key)
    ?? (/^repdb:[a-z0-9-]{1,100}$/.test(key) ? (await loadCatalog()).find(item=>item.key===key) : undefined)
  return <main className="form-check">
    <TrainingHeader active="lab"/>
    <section className="intro">
      <h1>{entry?.name ?? 'Form Check'}</h1>
      <p>{entry ? 'Check your movement with live camera feedback.' : 'This exercise could not be loaded. Choose an exercise from the catalog.'}</p>
    </section>
    <InjuryNotice/>
    {entry && <section className="panel" aria-label={entry.name+' form check'}>
      <ExerciseCoach key={entry.key} entry={entry} standalone/>
    </section>}
    <CatalogCoach/>
  </main>
}
