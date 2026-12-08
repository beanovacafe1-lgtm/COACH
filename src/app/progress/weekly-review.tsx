'use client'

import {useEffect,useState} from 'react'
import {accountClient as db,useAccountSession} from '../../engines/account'
import {localDateKey,weekStart} from '../../engines/stats'

type Review={week_start:string;summary:string;suggestions:string[]}

export default function WeeklyReview({deload}:{deload:boolean}) {
  const auth=useAccountSession()
  const owner=auth?.user.id
  const [review,setReview]=useState<Review|null>(null)
  const [notice,setNotice]=useState('')
  const [busy,setBusy]=useState(false)
  useEffect(()=>{
    if(!db||!owner) return
    let active=true
    db.from('coach_weekly_reviews').select('week_start,summary,suggestions').eq('week_start',localDateKey(weekStart(new Date()))).maybeSingle().then(({data})=>{
      if(active&&data)setReview(data)
    })
    return()=>{active=false}
  },[owner])
  async function generate() {
    if(!auth||busy)return
    setBusy(true)
    setNotice('')
    try{
      const response=await fetch('/api/workouts/review',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth.access_token},
        body:JSON.stringify({timeZone:Intl.DateTimeFormat().resolvedOptions().timeZone})})
      const data=await response.json()
      if(!response.ok){setNotice(data.error??'Could not generate a review.');return}
      setReview(data)
    } catch {setNotice('Could not generate a review. Try again.')}
    finally{setBusy(false)}
  }
  return <section className="panel">
    <h2>Weekly review</h2>
    {deload && <p>Consider a lighter week. Training volume rose while scores fell or planned sessions were missed.</p>}
    {review?<><small>Week of {review.week_start}</small><p>{review.summary}</p><ul>{review.suggestions.map(item=><li key={item}>{item}</li>)}</ul></>:
      <button type="button" disabled={busy} onClick={()=>void generate()}>{busy?'Generating…':'Generate this week’s review'}</button>}
    {notice && <p role="status">{notice}</p>}
  </section>
}

