'use client'

import {useEffect,useState} from 'react'
import Link from 'next/link'
import type {CatalogEntry} from '../../engines/catalog'

export default function CatalogCoach() {
  const [query,setQuery]=useState('')
  const [results,setResults]=useState<CatalogEntry[]>([])
  const [notice,setNotice]=useState('')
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
  return <section className="panel form-about" aria-label="Catalog form check">
    <h2>Check another exercise</h2>
    <label>Search the exercise catalog <input value={query} onChange={event=>{setResults([]);setNotice('');setQuery(event.target.value)}} maxLength={100}/></label>
    {notice && <p role="status">{notice}</p>}
    {results.length>0 && <div className="actions">{results.map(item=><Link className="secondary form-check-link" key={item.key} href={'/form-check?'+new URLSearchParams({exercise:item.key,name:item.name})}>{item.name}</Link>)}</div>}
  </section>
}
