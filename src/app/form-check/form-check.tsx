'use client'

import Link from 'next/link'
import {useEffect,useRef,useState,type RefObject} from 'react'
import {Camera} from 'lucide-react'
import {useCamera} from './useCamera'
import {usePose} from './usePose'
import Overlay,{drawPose} from './overlay'
import {feedbackSpeaker} from './feedback-speaker'
import {analyzeSquat,cues,initialSquat,mistakes,type Feedback,type Frame,type Mistake,type View} from './rules/squatRules'
import {sources,squatSources,type SourceKey} from './rules/sources'

function Badges({items}:{items:readonly SourceKey[]}) {
  return <span className="form-badges">{items.map(key=><a key={key} href={sources[key].url} title={sources[key].name+' · '+sources[key].title}>{key}</a>)}</span>
}

export default function FormCheck() {
  const [video,cameraStatus,cameraError,startCamera,stopCamera]=useCamera()
  const canvas=useRef<HTMLCanvasElement>(null)
  const rules=useRef(initialSquat())
  const speaker=useRef<ReturnType<typeof feedbackSpeaker>|null>(null)
  const lastCue=useRef<{id:Feedback;expires:number}|null>(null)
  const lastPaint=useRef(0)
  const [view,setView]=useState<View>('side')
  const [voice,setVoice]=useState(false)
  const [display,setDisplay]=useState({reps:0,visible:false,cue:null as Feedback|null})
  const [summary,setSummary]=useState<ReturnType<typeof initialSquat>|null>(null)
  const [attempt,setAttempt]=useState(0)
  const active=cameraStatus==='live'

  function onFrame(frame:Frame) {
    const next=analyzeSquat(rules.current,frame,view)
    rules.current=next
    const now=performance.now()
    if (!next.visible) lastCue.current=null
    if (next.feedback) {
      lastCue.current={id:next.feedback,expires:now+2100}
      if (voice) speaker.current?.say(cues[next.feedback].cue)
    }
    drawPose(canvas.current,frame,next.joints,!next.visible)
    if (now-lastPaint.current>=125) {
      lastPaint.current=now
      setDisplay({reps:next.reps,visible:next.visible,cue:lastCue.current && now<lastCue.current.expires ? lastCue.current.id : null})
    }
  }

  useEffect(()=>()=>speaker.current?.stop(),[])
  function start() {
    rules.current=initialSquat()
    lastCue.current=null
    lastPaint.current=0
    speaker.current=feedbackSpeaker()
    setDisplay({reps:0,visible:false,cue:null})
    setSummary(null)
    setAttempt(value=>value+1)
    void startCamera()
  }
  function end() {
    setSummary(rules.current)
    speaker.current?.stop()
    stopCamera()
  }
  function toggleVoice() {
    if (voice) speaker.current?.stop()
    else if (active) speaker.current?.say('Voice coaching is on.')
    setVoice(!voice)
  }

  const issues=summary ? (Object.keys(mistakes) as Mistake[])
    .filter(key=>summary.totals[key]>0)
    .sort((a,b)=>summary.totals[b]-summary.totals[a]) : []

  return <main className="form-check">
    <header className="top"><Link href="/" className="brand">COACH</Link><Link href="/#movement-capture">Motion Lab</Link></header>
    <section className="intro"><h1>Squat Form Analyzer</h1><p>Check your bodyweight squat with live camera feedback.</p></section>
    <div className="workspace form-check-grid">
      <section className="panel" aria-label="Live camera">
        <h2>Your video</h2>
        <div className="stage form-camera">
          <div className="feed" hidden={!active}><video ref={video} muted playsInline/><Overlay canvas={canvas}/></div>
          {!active && <div className="empty"><Camera size={32}/><span>{cameraStatus==='loading'?'Waiting for camera permission…':'Camera is off'}</span></div>}
        </div>
        {active && <LiveAnalysis key={attempt} video={video} onFrame={onFrame} display={display} view={view}/>}
        {cameraError && <p className="form-error" role="alert">{cameraError}</p>}
        <div className="actions form-actions">
          {cameraStatus==='idle' ? <button type="button" onClick={start}><Camera size={17}/>Start camera</button> :
            <button type="button" onClick={end}>{active?'End session':'Cancel'}</button>}
          <button type="button" className="secondary" aria-pressed={voice} onClick={toggleVoice}>Voice coaching {voice?'on':'off'}</button>
        </div>
      </section>

      <section className="panel form-setup">
        <h2>Camera setup</h2>
        <fieldset disabled={cameraStatus!=='idle'}>
          <legend>Camera angle</legend>
          <label><input type="radio" name="view" checked={view==='side'} onChange={()=>setView('side')}/> Side</label>
          <label><input type="radio" name="view" checked={view==='front'} onChange={()=>setView('front')}/> Front</label>
        </fieldset>
        <ol>
          <li>Set your camera on a stable surface around hip height.</li>
          <li>{view==='side'?'Stand sideways with the nearer foot, knee, hip and shoulder visible.':'Face the camera with both knees and feet visible.'}</li>
          <li>Step back until your head and feet fit in the frame. Stand tall briefly, then squat.</li>
        </ol>
        <p>{view==='side'?'Side view checks torso lean, squat depth and visible heel lift.':'Front view checks whether the knees move inward.'}</p>
        <p>Video and pose tracking stay in this browser. No video is uploaded or stored.</p>
      </section>
    </div>

    {summary && <section className="panel form-summary" aria-label="Session summary" aria-live="polite">
      <h2>Session summary</h2>
      <p><strong>{summary.reps} completed reps</strong>{summary.reps>0 && <> · <strong>{Math.round(100*summary.clean/summary.reps)}%</strong> clear reps</>}</p>
      <p>{summary.reps ? 'Clear reps had no flagged issue for the selected camera angle.' : 'Complete a full down-and-up movement to receive a score.'}</p>
      {issues.length>0 && <><h3>Most common issues</h3><ul>{issues.map(key=><li key={key}>
        <strong>{mistakes[key].label}</strong> · {summary.totals[key]} {summary.totals[key]===1?'rep':'reps'} <Badges items={squatSources[key]}/>
        <p>{mistakes[key].cue}</p>
      </li>)}</ul></>}
    </section>}

    <section className="panel form-about">
      <details><summary>About this analysis</summary>
        <p>Camera estimates depend on your view and the visibility of your joints. Numeric cutoffs are COACH estimates. This camera cannot measure pressure under each foot.</p>
        <ul>{(Object.keys(mistakes) as Mistake[]).map(key=><li key={key}>{mistakes[key].label} <Badges items={squatSources[key]}/></li>)}</ul>
        <p>Exercise safety <Badges items={squatSources.safety}/></p>
        <ul>{(Object.keys(sources) as SourceKey[]).map(key=><li key={key}><a href={sources[key].url}>{sources[key].title}</a> · {sources[key].name}{key==="NSCA" && <> · <a href={sources.NSCA.companion}>Squat technique reference</a></>}</li>)}</ul>
      </details>
      <p>Approximate analysis based on general guidance from recognized fitness organizations (NASM, ACE, NSCA, ACSM). Not a replacement for a qualified trainer. Stop if you feel pain.</p>
    </section>
  </main>
}

function LiveAnalysis({video,onFrame,display,view}:{
  video:RefObject<HTMLVideoElement|null>;onFrame:(frame:Frame)=>void;
  display:{reps:number;visible:boolean;cue:Feedback|null};view:View
}) {
  const pose=usePose(video,true,onFrame)
  const message=pose==='error'?'Tracking could not load. End the session and try again.' :
    pose==='loading'?'Loading pose tracking…' :
    !display.visible?'Move back or add light. Keep the required joints in frame.' :
    display.cue ? cues[display.cue].cue : 'Stand tall between repetitions and move with control.'
  return <section className="camera-coaching form-feedback" aria-label="Live feedback">
    <strong>{display.reps} reps</strong> · {view==='side'?'Side view':'Front view'}
    <p role="status">{message} {pose==='ready' && display.visible && display.cue && <Badges items={squatSources[display.cue]}/>}</p>
  </section>
}




