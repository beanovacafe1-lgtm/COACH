'use client'

import {useEffect,useRef,useState} from 'react'
import {accountClient as db,useAccountSession} from '../../engines/account'
import type {CatalogEntry} from '../../engines/catalog'
import {analyzeForm,framing,initialForm} from '../../engines/form/analyzer'
import {checks} from '../../engines/form/checks'
import {resolvePattern} from '../../engines/form/patterns'
import {formSummary,type FormSummary} from '../../engines/form-summary'
import type {Frame,View} from '../../engines/form/spec'
import {formSources,squatSources} from '../form-check/rules/sources'
import SourceBadges from '../form-check/source-badges'
import {useCamera} from '../form-check/useCamera'
import {usePose} from '../form-check/usePose'
import Overlay,{drawPose} from '../form-check/overlay'

import {feedbackSpeaker} from '../form-check/feedback-speaker'

const timing={countdown:3,second:1000,guideStep:20000,paint:125} as const
type Phase='closed'|'guide'|'countdown'|'active'|'done'
type Props={entry:CatalogEntry;holdTarget?:number;standalone?:boolean;onResult?:(summary:FormSummary,pain:boolean)=>Promise<boolean>}

export default function ExerciseCoach({entry,holdTarget,standalone=false,onResult}:Props) {
  const session=useAccountSession()
  const [video,cameraStatus,cameraError,startCamera,stopCamera]=useCamera()
  const canvas=useRef<HTMLCanvasElement>(null)
  const spec=resolvePattern(entry.key,entry.pattern,holdTarget)
  const analysis=useRef(initialForm())
  const [view,setView]=useState<View>(spec.recommendedView)
  const [form,setForm]=useState(initialForm)
  const speaker=useRef<ReturnType<typeof feedbackSpeaker>|null>(null)
  const guideRun=useRef(0)
  const guideTimer=useRef<ReturnType<typeof setTimeout>|null>(null)
  const lastPaint=useRef(0)
  const cueUntil=useRef(0)
  const lastCue=useRef<ReturnType<typeof initialForm>['cue']>(null)
  const englishVoice=useRef(false)
  const [phase,setPhase]=useState<Phase>('closed')
  const [guideDone,setGuideDone]=useState(false)
  const [step,setStep]=useState(-1)
  const [skipNext,setSkipNext]=useState(false)
  const [countdown,setCountdown]=useState<number>(timing.countdown)
  const [feedback,setFeedback]=useState('')
  const [framed,setFramed]=useState(false)
  const [notice,setNotice]=useState('')
  const localKey='coach:skip-guide:'+entry.key
  const owner=session?.user.id

  useEffect(()=>{
    let active=true
    if(db&&owner) {
      db.from('coach_exercise_prefs').select('skip_guide').eq('exercise_key',entry.key).maybeSingle().then(({data})=>{
        if(active) setSkipNext(data?.skip_guide??false)
      })
    } else {
      queueMicrotask(()=>{if(active) setSkipNext(window.localStorage.getItem(localKey)==='true')})
    }
    return ()=>{active=false}
  },[owner,entry.key,localKey])

  useEffect(()=>{
    if(phase!=='countdown') return
    const timer=window.setTimeout(()=>{
      if(countdown===1) setPhase('active')
      else setCountdown(countdown-1)
    },timing.second)
    return ()=>window.clearTimeout(timer)
  },[phase,countdown])

  useEffect(()=>()=>{guideRun.current++;if(guideTimer.current) clearTimeout(guideTimer.current);speaker.current?.stop()},[])

  function cancelGuide(){
    guideRun.current++
    if(guideTimer.current) clearTimeout(guideTimer.current)
    speaker.current?.stop()
    setStep(-1)
  }

  function narrate(){
    cancelGuide()
    setGuideDone(false)
    const speech=window.speechSynthesis
    const voice=speech?.getVoices().find(item=>/^en[-_]/i.test(item.lang))
    if(!speech||!voice||!entry.steps.length){setGuideDone(true);return}
    const id=guideRun.current
    function play(index:number){
      if(id!==guideRun.current) return
      if(index===entry.steps.length){setStep(-1);setGuideDone(true);return}
      setStep(index)
      const utterance=new SpeechSynthesisUtterance(entry.steps[index])
      utterance.lang='en-US'
      utterance.voice=voice!
      const stop=()=>{
        if(id!==guideRun.current) return
        cancelGuide()
        setGuideDone(true)
      }
      utterance.onerror=stop
      utterance.onend=()=>{if(guideTimer.current) clearTimeout(guideTimer.current);play(index+1)}
      guideTimer.current=setTimeout(stop,timing.guideStep)
      speech.speak(utterance)
    }
    play(0)
  }

  function open(){
    setNotice('')
    setForm(initialForm())
    setFeedback('')
    setFramed(false)
    analysis.current=initialForm()
    speaker.current=feedbackSpeaker()
    englishVoice.current=!!window.speechSynthesis?.getVoices().some(voice=>/^en(?:[-_]|$)/i.test(voice.lang))
    lastCue.current=null
    lastPaint.current=0
    setPhase(standalone?'active':'guide')
    void startCamera()
    if(standalone) return
    if(skipNext) setGuideDone(true)
    else narrate()
  }

  async function changePreference(value:boolean) {
    setSkipNext(value)
    if(!db||!owner){window.localStorage.setItem(localKey,String(value));return}
    const {error}=await db.from('coach_exercise_prefs').upsert({exercise_key:entry.key,skip_guide:value},{onConflict:'user_id,exercise_key'})
    if(error){setSkipNext(!value);setNotice('Could not save this guide preference.')}
  }

  function begin(){
    cancelGuide()
    analysis.current=initialForm()
    setCountdown(timing.countdown)
    setPhase('countdown')
  }

  function finish(pain=false) {
    cancelGuide()
    stopCamera()
    setPhase('done')
    const state=analysis.current
    setForm(state)
    const summary=formSummary(entry.key,spec,view,state)
    const completed=summary.reps>0 || (summary.hold_seconds??0)>0
    if(onResult && (completed||pain)) {
      void onResult(summary,pain).then(ok=>{if(!ok) setNotice(message=>[message,'Could not save this camera result.'].filter(Boolean).join(' '))})
    } else if(db&&owner&&completed) {
      void db.from('coach_form_sessions').insert(summary).then(({error})=>{
        if(error) setNotice(message=>[message,'Could not save this camera result.'].filter(Boolean).join(' '))
      })
    }
    if(pain) {

      setNotice('Stop this set and rest. If pain persists, speak with a qualified professional before trying an alternative.')
    } else {
      if(englishVoice.current) speaker.current?.say(analysis.current.reps?'Set complete. Review your movement cues before the next set.':'Set complete.')
    }
  }

  function onFrame(frame:Frame) {
    const now=performance.now()
    const message=framing(spec,frame,view)
    const next=phase==='active' ? analyzeForm(spec,analysis.current,message?{...frame,image:[]}:frame,view,now) : initialForm()
    if(phase==='active') analysis.current=next
    if(message) lastCue.current=null
    if(next.cue) {lastCue.current=next.cue;cueUntil.current=now+2000}
    const cue=now<cueUntil.current?lastCue.current:null
    const text=cue==='good'?'Good rep. Keep that control.':cue?checks[cue].cue:''
    if(next.cue&&text&&englishVoice.current) speaker.current?.say(text)
    drawPose(canvas.current,frame,next.joints,false)
    if(now-lastPaint.current<timing.paint) return
    lastPaint.current=now
    setFramed(!message)
    const limited=spec.analysisLevel==='limited'?'Technique feedback is unavailable for this exercise.':'Move at a controlled pace.'
    setFeedback(message||text||limited)
    setForm({...next,cue})
  }
  const pose=usePose(video,cameraStatus==='live',onFrame)
  const guidance=phase==='guide'||phase==='countdown'
  const idle=phase==='closed'||phase==='done'
  return <div className="exercise-coach">
    {idle && !standalone && <button type="button" className="secondary" onClick={open}>Check my form</button>}
    {(standalone||!idle) && <div className="workspace coach-workspace">
      <section aria-label="How to perform">
        <h3>How to perform {entry.name}</h3>
        <p>{spec.cameraGuide}</p>
        <label>Camera view <select value={view} disabled={phase!=='guide'&&!idle} onChange={event=>setView(event.target.value as View)}>{spec.views.map(item=><option key={item}>{item}</option>)}</select></label>
        <p className="tag">{spec.analysisLevel[0].toUpperCase()+spec.analysisLevel.slice(1)} analysis</p>
        <details><summary>What this can’t check</summary><ul>{spec.notChecked.map(item=><li key={item}>{item}</li>)}</ul></details>
        {entry.steps.length>0 && <ol>{entry.steps.map((text,index)=><li key={index} aria-current={step===index?'step':undefined}>{text}</li>)}</ol>}
        {entry.commonMistakes.length>0 && <><h4>Common mistakes</h4><ul>{entry.commonMistakes.map(text=><li key={text}>{text}</li>)}</ul></>}
        <p>{entry.safetyNote}</p>
        {entry.source.id!=='coach' && <a href={entry.source.url}>{entry.source.name}</a>}
        {guidance && <div className="actions">
          <button type="button" className="secondary" onClick={narrate}>Replay</button>
          <button type="button" className="secondary" onClick={()=>{cancelGuide();setGuideDone(true)}}>Skip</button>
          <label><input type="checkbox" checked={skipNext} onChange={event=>void changePreference(event.target.checked)}/> Skip next time</label>
        </div>}
      </section>
      <section aria-label="Exercise camera">
        <div className="stage"><div className="feed" hidden={cameraStatus!=='live'}><video ref={video} muted playsInline/><Overlay canvas={canvas}/></div>
          {cameraStatus!=='live' && <p className="empty">{cameraError||(idle?'Camera is off':cameraStatus==='loading'?'Waiting for camera permission…':'Camera is off')}</p>}
        </div>
        {cameraStatus==='live' && <p role="status">{pose==='error'?'Pose tracking could not load. Retry tracking to reconnect.':pose==='loading'?'Loading pose tracking…':feedback||'Waiting for a camera frame…'} {pose==='ready' && form.cue && <SourceBadges items={form.cue==='good'?squatSources.good:formSources[form.cue]}/>}</p>}
        <p>Approximate, experimental camera feedback. Video stays on this device.</p>
        {phase==='guide' && <button disabled={!guideDone||!framed||cameraStatus!=='live'||pose!=='ready'} onClick={begin}>Start</button>}
        {phase==='countdown' && <p role="status">Starting in {countdown}</p>}
        {phase==='active' && cameraStatus==='live' && pose==='ready' && <p>{spec.mode==='hold' ? form.holdSeconds+' / '+(spec.holdTargetSeconds??holdTarget)+' seconds' : form.reps+' reps'}</p>}
        <div className="actions">
          {idle ? <button type="button" onClick={open}>Start camera</button> : <>
            {cameraStatus==='idle' && <button type="button" onClick={()=>void startCamera()}>Retry camera</button>}
            {cameraStatus==='live' && pose==='error' && <button type="button" onClick={()=>{setFeedback('');void startCamera()}}>Retry tracking</button>}
            <button type="button" className="secondary" onClick={()=>finish()}>End</button>
            <button type="button" className="secondary" onClick={()=>finish(true)}>I feel pain</button>
          </>}
        </div>
      </section>
    </div>}
    {phase==='done' && <section aria-label="Camera set summary">
      <h3>Set summary</h3>
      <p>{spec.mode==='hold'?form.holdSeconds+' seconds held':form.reps+' reps'}{form.score!==null?' · '+form.score+'% form score':''}</p>
      <ul>{Object.entries(form.mistakes).map(([id,count])=>{
        const check=id as keyof typeof checks
        return <li key={id}>{checks[check].cue} · {count} <SourceBadges items={formSources[check]}/></li>
      })}</ul>
      <details><summary>What this can’t check</summary><ul>{spec.notChecked.map(item=><li key={item}>{item}</li>)}</ul></details>
    </section>}
    {notice && <p role="status">{notice}</p>}
  </div>
}



