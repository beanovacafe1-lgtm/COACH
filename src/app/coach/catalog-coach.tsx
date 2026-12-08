'use client'

import {useEffect,useState} from 'react'
import type {CatalogEntry} from '../../engines/catalog'
import ExerciseCoach from './exercise-coach'

export default function CatalogCoach() {
  const [query,setQuery]=useState('')
  const [results,setResults]=useState<CatalogEntry[]>([])
  const [entry,setEntry]=useState<CatalogEntry|null>(null)
  const [notice,setNotice]=useState('')
  useEffect(()=>{
    const params=new URLSearchParams(window.location.search)
    const linked=params.get('exercise')
    const name=params.get('name')
    if(!linked||!name) return
    const abort=new AbortController()
    fetch('/api/exercises/catalog?q='+encodeURIComponent(name),{signal:abort.signal}).then(async response=>{
      if(!response.ok) return
      const {entries}=await response.json() as {entries:CatalogEntry[]}
      if(!abort.signal.aborted) setEntry(entries.find(item=>item.key===linked)??null)
    }).catch(()=>{})
    return ()=>abort.abort()
  },[])
  useEffect(()=>{
    const value=query.trim()
    if(value.length<2) return
    const abort=new AbortController()
    const delay=window.setTimeout(()=>{
      fetch('/api/exercises/catalog?q='+encodeURIComponent(value),{signal:abort.signal}).then(async response=>{
        if(!response.ok) throw Error()
        const {entries}=await response.json() as {entries:CatalogEntry[]}
        if(!abort.signal.aborted){setResults(entries.slice(0,12));setNotice(entries.length?'':'No matching exercises.')}
      }).catch(()=>{if(!abort.signal.aborted) setNotice('Could not search exercises.')})
    },300)
    return ()=>{window.clearTimeout(delay);abort.abort()}
  },[query])
  return <section className="panel" aria-label="Catalog form check">
    <h2>Check another exercise</h2>
    <label>Search the exercise catalog <input value={query} onChange={event=>{setResults([]);setNotice('');setQuery(event.target.value)}} maxLength={100}/></label>
    {notice && <p role="status">{notice}</p>}
    {results.length>0 && <div className="actions">{results.map(item=><button type="button" className="secondary" key={item.key} onClick={()=>{setEntry(item);setResults([]);setQuery('')}}>{item.name}</button>)}</div>}
    {entry && <><h3>{entry.name}</h3><ExerciseCoach key={entry.key} entry={entry}/></>}
  </section>
}

