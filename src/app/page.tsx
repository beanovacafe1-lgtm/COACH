'use client'

import { useEffect, useRef, useState } from 'react'
import dynamic from 'next/dynamic'
import ExerciseSearch from './exercise-search'
import ExerciseDemo from './exercise-demo'
import TrainingHeader from './training-header'
import Learning from './learning'
import GymWalk from './gym-walk'
import SpotterWordmark from './spotter-wordmark'
import RunnerLoading from './runner-loading'
import { Camera, CircleStop, FileVideo } from 'lucide-react'
import { PoseLandmarker, HandLandmarker, FilesetResolver } from '@mediapipe/tasks-vision'
import type { Landmark } from '../engines/biomechanics'
import { bodyAngles } from '../engines/movement'

import { checkFraming, exerciseObservation, ready } from '../engines/framing'
import { coachFrame, exercises, initialCoaching, type ExerciseId } from '../engines/exercise'
import { assignPattern } from '../engines/catalog'
import { analyzeForm, framing as patternFraming, initialForm } from '../engines/form/analyzer'
import { checks } from '../engines/form/checks'
import { resolvePattern } from '../engines/form/patterns'
import type { View } from '../engines/form/spec'
import { drawPose } from './form-check/overlay'

const HeroBarbell = dynamic(() => import('./barbell-loader'), {
  ssr:false,
  loading:() => <p className="hero-model-loading" role="status">Loading barbell…</p>,
})

const modelUrl = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_full/float16/1/pose_landmarker_full.task'
const litePoseModel = modelUrl.replaceAll('pose_landmarker_full', 'pose_landmarker_lite')
const handModelUrl = 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task'
const wasmUrl = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'

type Run = { stream?: MediaStream; url?: string; model?: PoseLandmarker; hands?: HandLandmarker; frame?: number }
function drawConnections(context: CanvasRenderingContext2D, points: Landmark[], connections: readonly {start: number; end: number}[], width: number, height: number, color: string, pose: boolean) {
  const visible = (point: Landmark | undefined): point is Landmark => !!point
    && Number.isFinite(point.x) && Number.isFinite(point.y)
    && point.x >= 0 && point.x <= 1 && point.y >= 0 && point.y <= 1
    && (!pose || (point.visibility ?? 0) >= .75)
  context.strokeStyle = color
  context.fillStyle = color
  context.lineWidth = 3
  context.beginPath()
  for (const {start, end} of connections) {
    const first = points[start]
    const last = points[end]
    if (!visible(first) || !visible(last)) continue
    context.moveTo(first.x * width, first.y * height)
    context.lineTo(last.x * width, last.y * height)
  }
  context.stroke()
  for (const point of points) {
    if (!visible(point)) continue
    context.beginPath()
    context.arc(point.x * width, point.y * height, 3, 0, Math.PI * 2)
    context.fill()
  }
}

export default function MotionLab() {
  const video = useRef<HTMLVideoElement>(null)
  const overlay = useRef<HTMLCanvasElement>(null)
  const run = useRef<Run | null>(null)
  const [tab, setTab] = useState<'lab' | 'learning'>('lab')
  const [source, setSource] = useState<'camera' | 'video' | null>(null)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('Ready for a recording or camera')
  const [consent, setConsent] = useState(false)
  const [picking,setPicking] = useState(false)
  useEffect(() => {
    const followSection = () => {if (window.location.hash === '#learning') {setPicking(false);setTab('learning')}}
    const frame = requestAnimationFrame(followSection)
    window.addEventListener('hashchange',followSection)
    return () => {cancelAnimationFrame(frame);window.removeEventListener('hashchange',followSection)}
  },[])
  const [pickedName,setPickedName] = useState('')

  const [exercise, setExercise] = useState<ExerciseId | ''>('')
  const [side, setSide] = useState<'Left' | 'Right'>('Left')
  const [coaching, setCoaching] = useState(initialCoaching)
  const configuration = exercise ? exercises[exercise] : null
  const pattern = pickedName && !configuration
    ? assignPattern({key:'',name:pickedName,equipment:[],muscles:{primary:[],secondary:[]}})
    : null
  const catalogSpec = pattern ? resolvePattern('',pattern) : null
  const hasLiveCoaching = !!configuration || (catalogSpec !== null && catalogSpec.analysisLevel!=='limited')
  const [view,setView] = useState<View|null>(null)
  const currentView = view ?? catalogSpec?.recommendedView ?? 'side'
  const [catalogCoaching,setCatalogCoaching] = useState(initialForm)
  const [framing, setFraming] = useState('')
  const [voiceNotice, setVoiceNotice] = useState('')
  const voiceEnabled = useRef(false)

  function speak(text: string) {
    if (!voiceEnabled.current || !('speechSynthesis' in window)) return
    const utterance = new SpeechSynthesisUtterance(text)
    const available = window.speechSynthesis.getVoices().filter(item => /^en(?:[-_]|$)/i.test(item.lang))
    utterance.voice = available.find(item => /^en-US$/i.test(item.lang)) ?? available[0] ?? null
    utterance.lang = utterance.voice?.lang ?? 'en-US'
    utterance.onstart = () => setVoiceNotice('Voice on')
    utterance.onerror = event => {
      if (event.error !== 'canceled' && event.error !== 'interrupted') {
        voiceEnabled.current = false
        setVoiceNotice('Audio could not play. Coaching cues are shown on screen.')
      }
    }
    window.speechSynthesis.speak(utterance)
  }

  function toggleVoice() {
    if (!('speechSynthesis' in window)) {
      setVoiceNotice('This browser does not support voice coaching.')
      return
    }
    if (voiceEnabled.current) {
      voiceEnabled.current = false
      window.speechSynthesis.cancel()
      setVoiceNotice('Voice off')
      return
    }
    voiceEnabled.current = true
    setVoiceNotice('Voice on')
    speak('Voice coach ready.')
  }

  function stop(message = 'Session stopped') {
    const active = run.current
    run.current = null
    if (voiceEnabled.current && 'speechSynthesis' in window) window.speechSynthesis.cancel()
    setFraming('')
    if (active?.frame !== undefined) cancelAnimationFrame(active.frame)
    active?.stream?.getTracks().forEach(track => track.stop())
    active?.model?.close()
    active?.hands?.close()
    const player = video.current
    if (player) {
      player.pause()
      player.srcObject = null
      player.removeAttribute('src')
      player.load()
    }
    if (active?.url) URL.revokeObjectURL(active.url)
    const canvas = overlay.current
    canvas?.getContext('2d')?.clearRect(0, 0, canvas.width, canvas.height)
    setSource(null)
    setLoading(false)
    setStatus(message)
  }

  async function start(file?: File) {
    const player = video.current
    const canvas = overlay.current
    const context = canvas?.getContext('2d')
    if (!player || !canvas || !context || !consent || (!exercise && !pickedName)) return
    stop()
    setCoaching(initialCoaching)
    setCatalogCoaching(initialForm())
    if (file && (!file.type.startsWith('video/') || file.size > 500 * 1024 * 1024)) {
      setStatus('Choose a browser-supported video up to 500 MB.')
      return
    }
    const active: Run = {}
    run.current = active
    setLoading(true)
    setSource(file ? 'video' : 'camera')
    setStatus(file ? 'Loading video and tracking models' : 'Requesting camera permission')
    try {
      if (file) {
        active.url = URL.createObjectURL(file)
        player.src = active.url
      } else {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('camera unavailable')
        const stream = await navigator.mediaDevices.getUserMedia({ video: { width: {ideal: 960}, height: {ideal: 540} }, audio: false })
        if (run.current !== active) {
          stream.getTracks().forEach(track => track.stop())
          return
        }
        active.stream = stream
        player.srcObject = stream
      }
      setStatus(configuration || catalogSpec ? 'Loading exercise tracking model' : 'Loading body and hand models')
      const vision = await FilesetResolver.forVisionTasks(wasmUrl)
      if (run.current !== active) return
      const model = await PoseLandmarker.createFromOptions(vision, {baseOptions: { modelAssetPath: configuration ? modelUrl : litePoseModel }, runningMode: 'VIDEO', numPoses: 1, minPoseDetectionConfidence: .55, minPosePresenceConfidence: .55})
      if (run.current !== active) {
        model.close()
        return
      }
      active.model = model
      const hands = configuration || catalogSpec ? undefined : await HandLandmarker.createFromOptions(vision, {baseOptions: {modelAssetPath: handModelUrl}, runningMode: 'VIDEO', numHands: 2})
      if (run.current !== active) {
        hands?.close()
        return
      }
      active.hands = hands
      await player.play()
      if (run.current !== active) return
      setLoading(false)
      setStatus('Analyzing visible landmarks')
      let previousTime = -1
      let previousFrame = -Infinity
      let exerciseState = initialCoaching
      let catalogState = initialForm()
      let catalogCue = ''
      let catalogCueUntil = 0
      let voiceCandidate = ''
      let candidateSince = 0
      let lastSpoken = -Infinity
      let spoken = ''

      function tick(now: number) {
        if (run.current !== active || !player || !context || !canvas) return
        if (player.ended) {
          stop('Video analysis complete')
          return
        }
        if (now - previousFrame >= 85 && player.readyState >= 2 && player.currentTime !== previousTime) {
          previousFrame = now
          previousTime = player.currentTime
          try {
            const detectedPose = model.detectForVideo(player, now)
            const points = detectedPose.landmarks[0] ?? []
            const width = player.videoWidth
            const height = player.videoHeight
            if (canvas.width !== width || canvas.height !== height) {
              canvas.width = width
              canvas.height = height
            }
            const detected = hands?.detectForVideo(player, now)
            context.clearRect(0, 0, width, height)
            if(!catalogSpec) drawConnections(context, points, PoseLandmarker.POSE_CONNECTIONS, width, height, '#20d9b5', true)
            detected?.landmarks.forEach(hand => drawConnections(context, hand, HandLandmarker.HAND_CONNECTIONS, width, height, '#82aaff', false))
            let cue = ''
            let tracked = false
            if (configuration && exercise) {
              const current = new Map(bodyAngles(points, width, height).map(({label, value}) => [label, value]))
              const quality = checkFraming(points, exercise, side, width, height)
              tracked = quality === ready
              setFraming(quality)
              const angle = tracked ? current.get(`${side} ${configuration.joint}`) ?? null : null
              exerciseState = coachFrame(configuration, exerciseState, angle, player.currentTime * 1000)
              const observation = tracked ? exerciseObservation(points, exercise, side, width, height) : ''
              cue = tracked ? observation || exerciseState.cue : quality
              setCoaching({...exerciseState, cue})
            } else if(catalogSpec) {
              const frame={image:points,world:detectedPose.worldLandmarks[0]??[],width,height}
              const quality=patternFraming(catalogSpec,frame,currentView)
              catalogState=analyzeForm(catalogSpec,catalogState,quality?{...frame,image:[]}:frame,currentView,player.currentTime*1000)
              tracked=catalogState.visible
              if(!tracked) {catalogCue='';catalogCueUntil=0}
              else if(catalogState.cue) {
                catalogCue=catalogState.cue==='good'?'Good rep. Keep that control.':checks[catalogState.cue].cue
                catalogCueUntil=now+1900
              }
              cue=quality||(!tracked?'Keep the required joints in frame.':now<catalogCueUntil?catalogCue:
                hasLiveCoaching?'Tracking form. Move with control.':'Tracking movement. Rep counts are estimates.')
              setFraming(tracked?ready:cue)
              setCoaching({...initialCoaching,cue})
              setCatalogCoaching(catalogState)
              drawPose(canvas,frame,catalogState.joints,false)
            }
            if(hasLiveCoaching) {
              if (cue !== voiceCandidate) {
                voiceCandidate = cue
                candidateSince = now
              }
              if (voiceEnabled.current && cue && cue!=='Tracking form. Move with control.' && now - candidateSince >= 700 && now - lastSpoken >= 4200
                && (cue !== spoken || (!tracked && now - lastSpoken >= 12000)) && !window.speechSynthesis.speaking) {
                speak(cue)
                lastSpoken = now
                spoken = cue
              }
            }
            const bodyVisible = points.some(point => point.visibility >= .75)
            const handsVisible = (detected?.landmarks.length ?? 0) > 0
            setStatus(bodyVisible && handsVisible ? 'Tracking body and hands' : bodyVisible ? 'Tracking body' : handsVisible ? 'Tracking hands' : 'No clear landmarks. Move back and keep the lens uncovered.')
          } catch {
            stop('Movement processing failed. Try another video or restart the camera.')
            return
          }
        }
        active.frame = requestAnimationFrame(tick)
      }
      active.frame = requestAnimationFrame(tick)
    } catch (error) {
      if (run.current !== active) return
      const denied = error instanceof DOMException && error.name === 'NotAllowedError'
      stop(denied ? 'Camera or playback permission was denied.' : 'Could not start analysis. Check the source and model connection.')
    }
  }

  function chooseExercise(name:string,id?:ExerciseId) {
    const normalized = name.toLowerCase().replace(/[^a-z0-9]/g,'')
    const supported = id ?? (Object.keys(exercises) as ExerciseId[]).find(key => exercises[key].label.toLowerCase().replace(/[^a-z0-9]/g,'') === normalized)
    setExercise(supported ?? '')
    setPickedName(name)
    setView(null)
    setCoaching(initialCoaching)
    setCatalogCoaching(initialForm())
    setPicking(false)
    setTab('lab')
    requestAnimationFrame(() => document.getElementById('movement-capture')?.scrollIntoView({block:'start'}))
  }

  const activeTab=picking ? 'learning' : tab
  return <main data-training-view={activeTab}>
    <TrainingHeader active={activeTab} onSelect={next => {if (next === "learning" && run.current) stop();setPicking(false);setTab(next)}}/>
    {picking ? <><button type="button" className="secondary" onClick={() => setPicking(false)}>Back to Motion Lab</button><Learning onPick={chooseExercise}/></> : tab === 'learning' ? <Learning onPick={chooseExercise}/> : <>
    <GymWalk>
      <SpotterWordmark/>
    </GymWalk>
    <section id="gym-training-floor" className="intro training-hero" onPointerMove={event => {
      if (event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
      const hero=event.currentTarget
      const rect=hero.getBoundingClientRect()
      hero.style.setProperty('--hero-pointer-x',((event.clientX-rect.left)/rect.width*16-8)+'px')
      hero.style.setProperty('--hero-pointer-y',((event.clientY-rect.top)/rect.height*10-5)+'px')
    }} onPointerLeave={event => {
      event.currentTarget.style.removeProperty('--hero-pointer-x')
      event.currentTarget.style.removeProperty('--hero-pointer-y')
    }}>
      <div className="hero-copy">
        <p className="hero-kicker">Spotter Motion Lab</p><h2 className="gym-training-title"><span>Train with</span><br/><em>better form.</em></h2>
        <p className="hero-description">Explore the muscles behind your movement, then get real-time feedback as you train.</p>
        <div className="hero-actions">
          <a className="hero-button" href="#movement-capture">Open Motion Lab</a>
          <button type="button" onClick={() => {if (run.current) stop(); setPicking(false); setTab('learning')}}>Explore anatomy</button>
        </div>
      </div>
      <div className="hero-art">
        <HeroBarbell brand="GYM" lines={[]} autoPlay/>
      </div>
    </section>
    <div className="workspace lab-workspace">
      <section className="panel" id="movement-capture">
        <h2>Motion Lab</h2>
        {!source && <div className="exercise-options"><button type="button" className="secondary" onClick={() => setPicking(true)}>{pickedName || exercise ? "Change exercise" : "Choose from muscle map"}</button><ExerciseSearch onPick={chooseExercise}/></div>}
        {pickedName && <p role="status"><strong>{pickedName}</strong> · {hasLiveCoaching ? 'Live coaching available' : 'Joint tracking available'}</p>}
        <div className="exercise-options">
          <label>Exercise
            <select value={pickedName ? "selected-exercise" : exercise} disabled={!!source} onChange={event => {if (event.target.value === "selected-exercise") return; setExercise(event.target.value as ExerciseId | ''); setPickedName(''); setCoaching(initialCoaching)}}>
              {pickedName && <option value="selected-exercise">{pickedName}</option>}
              <option value="" disabled>Choose an exercise</option>
              {Object.entries(exercises).filter(([,config]) => config.label !== pickedName).map(([id, config]) => <option key={id} value={id}>{config.label}</option>)}
            </select>
          </label>
          {configuration && <label>Side facing the camera
            <select value={side} disabled={!!source} onChange={event => {setSide(event.target.value === 'Right' ? 'Right' : 'Left'); setCoaching(initialCoaching)}}>
              <option value="Left">Left</option><option value="Right">Right</option>
            </select>
          </label>}
          {catalogSpec && <label>Camera view
            <select value={currentView} disabled={!!source} onChange={event=>setView(event.target.value as View)}>
              {catalogSpec.views.map(angle=><option value={angle} key={angle}>{angle==='front'?'Front':'Side'}</option>)}
            </select>
          </label>}
        </div>
        {hasLiveCoaching && <div className="voice-controls">
          <button type="button" className="secondary" onClick={toggleVoice} aria-pressed={voiceNotice === 'Voice on'}>Voice coach</button>
          <span role="status">{voiceNotice}</span>
        </div>}
        <div className="lab-preview-pair"><ExerciseDemo name={pickedName || configuration?.label || ""} exercise={exercise} key={pickedName || exercise}/><section aria-label="Your camera or video"><h3>Your video</h3><div className="stage" aria-busy={loading}>
          {loading && <RunnerLoading/>}
          <div className="feed" hidden={!source}><video ref={video} muted playsInline/><canvas ref={overlay} aria-hidden="true"/></div>
          {!source && <div className="empty"><Camera size={32}/><span>{!exercise && !pickedName ? "Choose an exercise to start" : !consent ? "Enable camera or video analysis below" : "Start your camera or open a video below"}</span></div>}
        </div>
        {(configuration || catalogSpec) && <section className="coaching camera-coaching" aria-label="Exercise analysis">
          <div className="camera-coaching-row">
            {catalogSpec?.mode==='hold'
              ? <p><strong>{catalogCoaching.holdSeconds}</strong> seconds held</p>
              : <p><strong>{configuration ? coaching.count : catalogCoaching.reps}</strong> completed reps</p>}
            {source && framing && <p className={framing === ready ? 'tracking-good' : 'tracking-limited'}>{framing === ready ? ready : 'Tracking limited'}</p>}
          </div>
          <p aria-live="polite">{source && coaching.cue ? coaching.cue : configuration?.setup ?? catalogSpec?.cameraGuide}</p>
          {configuration && <details><summary>Rep targets</summary><p>Start at {configuration.start}° or more and reach {configuration.turn}° or less. Use a comfortable range.</p></details>}
        </section>}
        <p role="status" className="status">{status}</p>
        <label className="consent"><input type="checkbox" checked={consent} onChange={event => {setConsent(event.target.checked); if (!event.target.checked && run.current) stop('Analysis permission withdrawn')}}/> Allow experimental analysis on this device</label>
        <div className="actions">
          <button disabled={!consent || !!source || (!exercise && !pickedName)} onClick={() => void start()}><Camera size={17}/>Start camera</button>
          <label className="file"><FileVideo size={17}/>Open video<input type="file" aria-label="Open video" accept="video/*" disabled={!consent || !!source || (!exercise && !pickedName)} onChange={event => {const file = event.target.files?.[0]; event.target.value = ''; if (file) void start(file)}}/></label>
          <button className="secondary" disabled={!source} onClick={() => stop()}><CircleStop size={17}/>Stop</button>
        </div>
        </section></div>
      </section>

    </div>
    </>}
  </main>
}






