'use client'
import {useEffect,useState} from 'react'
import {lessons} from '../engines/learning'
import type {CatalogEntry} from '../engines/catalog'
import type {ExerciseId} from '../engines/exercise'

type Match = {name:string;coaching?:ExerciseId}
export default function ExerciseSearch({onPick}:{onPick:(name:string,id?:ExerciseId)=>void}) {
  const [query,setQuery]=useState('')
  const [remote,setRemote]=useState<{query:string;results:Match[];failed?:boolean}|null>(null)
  const name=query.trim()
  useEffect(()=>{
    if(name.length<2) return
    const abort=new AbortController()
    const timer=setTimeout(async()=>{
      const fromRepDB=fetch('/api/exercises/catalog?q='+encodeURIComponent(name),{signal:abort.signal}).then(async response=>{
        if (!response.ok) throw Error('Catalog unavailable')
        const {entries}=await response.json() as {entries:CatalogEntry[]}
        return entries.filter(item=>item.name.toLowerCase().includes(name.toLowerCase())).slice(0,12).map(item=>({name:item.name}))
      })
      const fromWger = fetch('/api/exercises/wger?name='+encodeURIComponent(name),{signal:abort.signal}).then(async response=>{
        if (!response.ok) throw Error('Search unavailable')
        const {results} = await response.json() as {results:Match[]}
        return results
      })
      const responses = await Promise.allSettled([fromRepDB,fromWger])
      if (!abort.signal.aborted) setRemote({query:name,results:responses.flatMap(result=>result.status==='fulfilled'?result.value:[]),failed:responses.every(result=>result.status==='rejected')})
    },450)
    return ()=>{clearTimeout(timer);abort.abort()}
  },[name])
  const local=name.length>=2 ? lessons.filter(item=>item.name.toLowerCase().includes(name.toLowerCase())) : []
  const matches=new Map<string,Match>(local.map(item=>[item.name.toLowerCase(),item]))
  if(remote?.query===name) for(const item of remote.results) if(!matches.has(item.name.toLowerCase())) matches.set(item.name.toLowerCase(),item)
  return <div className="exercise-search">
    <label>Find an exercise<input className="exercise-typeahead" value={query} onChange={event=>{setQuery(event.target.value);setRemote(null)}} maxLength={80} autoComplete="off" spellCheck={false} placeholder="e.g. squat"/></label>
    {name.length>=2 && <div className="exercise-suggestions">
      {!!matches.size && <ul aria-label="Exercise suggestions">{[...matches.values()].map(item=><li key={item.name}><button type="button" className="secondary" onClick={()=>{onPick(item.name,item.coaching);setQuery('');setRemote(null)}}>{item.name}</button></li>)}</ul>}
      {remote?.query!==name ? <p role="status">Searching…</p> : remote.failed ? <p role="status">Online suggestions are unavailable.</p> : !matches.size && <p role="status">No matching exercise found.</p>}
    </div>}
  </div>
}




