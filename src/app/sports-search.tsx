'use client'

import {useEffect,useRef,useState,type FormEvent} from 'react'
import {sportsTopics,type SportsResult,type SportsTopic} from '../engines/sports-search'

export default function SportsSearch(){
  const [topic,setTopic]=useState<SportsTopic>('squat')
  const [results,setResults]=useState<SportsResult[]|null>(null)
  const [notice,setNotice]=useState('')
  const [pending,setPending]=useState(false)
  const active=useRef<AbortController|null>(null)
  useEffect(()=>()=>active.current?.abort(),[])

  async function search(event:FormEvent<HTMLFormElement>){
    event.preventDefault()
    active.current?.abort()
    const controller=new AbortController()
    active.current=controller
    setPending(true)
    setNotice('')
    setResults(null)
    try{
      const response=await fetch('/api/exercises/sports-search?topic='+encodeURIComponent(topic),{signal:controller.signal})
      const data=await response.json()
      if(controller.signal.aborted) return
      if(!response.ok) setNotice(data.error??'Sports search is unavailable.')
      else setResults(data.results)
    }catch{
      if(!controller.signal.aborted) setNotice('Sports search is unavailable. Try again.')
    }finally{
      if(!controller.signal.aborted) setPending(false)
    }
  }

  return <details className="panel exercise-list-status">
    <summary>Search sports references</summary>
    <p>Find exercise guidance from NASM, ACE, NSCA, and ACSM.</p>
    <form className="actions" onSubmit={search}>
      <label>Topic <select value={topic} disabled={pending} onChange={event=>setTopic(event.target.value as SportsTopic)}>
        {Object.entries(sportsTopics).map(([key,label])=><option key={key} value={key}>{label}</option>)}
      </select></label>
      <button disabled={pending}>{pending?'Searching…':'Search references'}</button>
    </form>
    {notice && <p role="status">{notice}</p>}
    {results?.length ? <ul>{results.map(item=><li key={item.url}><a href={item.url} target="_blank" rel="noopener noreferrer">{item.title}</a> · {item.source}</li>)}</ul> :
      results && <p role="status">No results from the selected organizations.</p>}
  </details>
}

