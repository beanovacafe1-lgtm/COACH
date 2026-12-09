'use client'

import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowUp} from 'lucide-react'
import type {PlannerInput} from '../../engines/planner'

export type ChatSettings=Omit<PlannerInput,'injuries'|'weak_points'>
type Message={role:'assistant'|'user';content:string}
const first:Message={role:'assistant',content:'Tell me your fitness goal and how often you can train. I’ll ask for anything else I need to draft your plan.'}

export default function PlannerChat({token,busy,onDraft}:{token:string;busy:boolean;onDraft:(settings:ChatSettings)=>void}) {
  const [messages,setMessages]=useState([first])
  const [value,setValue]=useState('')
  const [waiting,setWaiting]=useState(false)
  const [error,setError]=useState('')
  const [settings,setSettings]=useState<ChatSettings|null>(null)
  const log=useRef<HTMLDivElement>(null)
  const request=useRef<AbortController|null>(null)
  useEffect(()=>()=>request.current?.abort(),[])
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[messages])

  async function send(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content=value.trim()
    if(!content||request.current||busy) return
    const controller=new AbortController()
    request.current=controller
    const pending:Message[]=[...messages,{role:'user',content}]
    setValue('')
    setError('')
    setSettings(null)
    setWaiting(true)
    try {
      const response=await fetch('/api/workouts/chat',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
        body:JSON.stringify(pending.slice(-21)),signal:controller.signal,
      })
      const data=await response.json() as {reply?:string;settings?:ChatSettings;error?:string}
      if(!response.ok||!data.reply) throw new Error(data.error||'Could not send your message.')
      setMessages([...pending,{role:'assistant',content:data.reply}])
      setSettings(data.settings??null)
    } catch (cause) {
      if(!controller.signal.aborted) {
        setValue(content)
        setError(cause instanceof Error?cause.message:'Could not send your message.')
      }
    } finally {
      request.current=null
      if(!controller.signal.aborted) setWaiting(false)
    }
  }

  return <section className="planner-chat" aria-labelledby="planner-chat-title">
    <h3 id="planner-chat-title">Plan with Gemini</h3>
    <div ref={log} className="planner-chat-log" role="log" aria-label="Workout chat">
      {messages.map((message,index)=><p key={index} className={message.role==='user'?'planner-chat-user':undefined}>{message.content}</p>)}
    </div>
    <form className="planner-chat-composer" onSubmit={send}>
      <textarea aria-label="Your workout message" placeholder="I want to train three days a week…" rows={2} maxLength={800} value={value} disabled={waiting} onChange={event=>setValue(event.target.value)}
        onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit()}}}/>
      <button type="submit" aria-label="Send message" disabled={waiting||busy||!value.trim()}><ArrowUp aria-hidden="true" size={19}/></button>
    </form>
    {waiting&&<p role="status">Gemini is reviewing your preferences…</p>}
    {error&&<p role="alert">{error}</p>}
    {settings&&<button type="button" disabled={busy||waiting} onClick={()=>onDraft(settings)}>Draft this plan</button>}
  </section>
}
