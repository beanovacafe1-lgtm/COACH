'use client'

import {useEffect,useRef,useState,type FormEvent} from 'react'
import {ArrowUp,Dumbbell,Plus,Square} from 'lucide-react'
import {equipmentTags} from '../../engines/catalog'
import {nextIntake,quickPreference,type ChatPreferences,type ChatSettings} from '../../engines/planner-chat-intake'

export type {ChatSettings} from '../../engines/planner-chat-intake'
type Message={role:'assistant'|'user';content:string}
const first:Message={role:'assistant',content:'Tell me your fitness goal and how often you can train. I’ll ask for anything else I need to draft your plan.'}

export default function PlannerChat({token,busy,onDraft}:{token:string;busy:boolean;onDraft:(settings:ChatSettings)=>void}) {
  const [messages,setMessages]=useState([first])
  const [value,setValue]=useState('')
  const [waiting,setWaiting]=useState(false)
  const [error,setError]=useState('')
  const [settings,setSettings]=useState<ChatSettings|null>(null)
  const [preferences,setPreferences]=useState<ChatPreferences>({})
  const [injury,setInjury]=useState(false)
  const log=useRef<HTMLDivElement>(null)
  const input=useRef<HTMLTextAreaElement>(null)
  const toolsMenu=useRef<HTMLDetailsElement>(null)
  const request=useRef<AbortController|null>(null)
  useEffect(()=>()=>{const active=request.current;request.current=null;active?.abort()},[])
  useEffect(()=>{if(log.current)log.current.scrollTop=log.current.scrollHeight},[messages])

  async function send(event:FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const content=value.trim()
    if(!content||request.current||busy) return
    const pending:Message[]=[...messages,{role:'user',content}]
    const quick=injury ? null : quickPreference(content,preferences)
    if(quick) {
      const next=nextIntake(quick)
      setError('')
      setValue('')
      setMessages([...pending,{role:'assistant',content:next.reply}])
      setPreferences(quick)
      setSettings('settings' in next ? next.settings??null : null)
      return
    }
    const controller=new AbortController()
    request.current=controller
    setError('')
    setWaiting(true)
    try {
      const response=await fetch('/api/workouts/chat',{
        method:'POST',headers:{'Content-Type':'application/json',Authorization:`Bearer ${token}`},
        body:JSON.stringify(pending.slice(-21)),signal:controller.signal,
      })
      const data=await response.json() as {reply?:string;settings?:ChatSettings;preferences?:ChatPreferences;injury?:boolean;error?:string}
      if(!response.ok||!data.reply) throw new Error(data.error||'Could not send your message.')
      if(controller.signal.aborted) return
      setValue('')
      setMessages([...pending,{role:'assistant',content:data.reply}])
      setSettings(data.settings??null)
      if(data.preferences) {
        setPreferences(data.preferences)
        setInjury(false)
      } else if(data.injury) setInjury(true)
    } catch (cause) {
      if(!controller.signal.aborted) {
        setValue(content)
        setError(cause instanceof Error?cause.message:'Could not send your message.')
      }
    } finally {
      if(request.current===controller) {
        request.current=null
        setWaiting(false)
      }
    }
  }

  function addEquipment(equipment:string) {
    setValue(previous=>{
      const note=`Available equipment: ${equipment}.`
      const prefix=previous.trimEnd()
      return prefix ? `${prefix.slice(0,799-note.length)}\n${note}` : note
    })
    if(toolsMenu.current) toolsMenu.current.open=false
    input.current?.focus()
  }

  return <section className="planner-chat" aria-label="Workout planner chat">
    <div ref={log} className="planner-chat-log" role="log" aria-label="Workout chat">
      {messages.map((message,index)=><p key={index} className={message.role==='user'?'planner-chat-user':undefined}>{message.content}</p>)}
    </div>
    <form className="planner-chat-composer" onSubmit={send} onKeyDown={event=>{
      if(event.key!=='Escape') return
      if(waiting) request.current?.abort()
      else if(toolsMenu.current?.open) {
        toolsMenu.current.open=false
        toolsMenu.current.querySelector('summary')?.focus()
      }
    }}>
      <textarea ref={input} aria-label="Your workout message" placeholder="I want to train three days a week…" rows={2} maxLength={800} value={value} disabled={waiting} onChange={event=>setValue(event.target.value)}
        onKeyDown={event=>{if(event.key==='Enter'&&!event.shiftKey&&!event.nativeEvent.isComposing){event.preventDefault();event.currentTarget.form?.requestSubmit()}}}/>
      <div className="planner-chat-toolbar">
        <details className="planner-chat-tools" ref={toolsMenu}>
          <summary aria-label="Add equipment to message" title="Add equipment"><Plus aria-hidden="true" size={20}/></summary>
          <div className="planner-chat-equipment" aria-label="Add equipment">
            {equipmentTags.map(equipment=><button key={equipment} type="button" disabled={waiting} onClick={()=>addEquipment(equipment)}>
              <Dumbbell aria-hidden="true" size={16}/>{equipment}
            </button>)}
          </div>
        </details>
        <div className="planner-chat-actions">
          <span className="planner-chat-model" aria-label="Model: Gemini">Gemini</span>
          {waiting
            ? <button className="planner-chat-send" type="button" aria-label="Stop response" onClick={()=>request.current?.abort()}><Square aria-hidden="true" size={15} fill="currentColor"/></button>
            : <button className="planner-chat-send" type="submit" aria-label="Send message" disabled={busy||!value.trim()}><ArrowUp aria-hidden="true" size={20}/></button>}
        </div>
      </div>
    </form>
    {waiting&&<p role="status">Gemini is reviewing your preferences…</p>}
    {error&&<p role="alert">{error}</p>}
    {settings&&<button type="button" disabled={busy||waiting} onClick={()=>onDraft(settings)}>Draft this plan</button>}
  </section>
}
