import {useEffect,useRef,useState,type RefObject} from 'react'
import type {Frame} from './rules/squatRules'

const wasm = 'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
const lite = 'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'
const maxFrameErrors=3

// Pass frames into an exercise-specific rules module. Adding an exercise does not require changing capture or pose inference.
export function usePose(video:RefObject<HTMLVideoElement|null>, active:boolean, onFrame:(frame:Frame)=>void) {
  const listener = useRef(onFrame)
  const [status,setStatus] = useState<'loading'|'ready'|'error'>('loading')
  useEffect(()=>{listener.current=onFrame},[onFrame])
  useEffect(()=>{
    if (!active) return
    let closed=false
    let frame=0
    let dispose:(()=>void)|undefined
    async function load() {
      setStatus('loading')
      try {
        const {PoseLandmarker,FilesetResolver}=await import('@mediapipe/tasks-vision')
        const files=await FilesetResolver.forVisionTasks(wasm)
        if (closed) return
        const pose=await PoseLandmarker.createFromOptions(files,{
          baseOptions:{modelAssetPath:lite},runningMode:'VIDEO',numPoses:1,
          minPoseDetectionConfidence:.5,minPosePresenceConfidence:.5,minTrackingConfidence:.5,
        })
        if (closed) {pose.close();return}
        dispose=()=>pose.close()
        setStatus('ready')
        let previous=-1
        let lastInference=0
        let failures=0
        function tick(now:number) {
          if (closed) return
          const input=video.current
          try {
            if (input && input.readyState>=2 && input.videoWidth && input.videoHeight && input.currentTime!==previous && now-lastInference>=50) {
              previous=input.currentTime
              lastInference=now
              const result=pose.detectForVideo(input,now)
              listener.current({image:result.landmarks[0]??[],world:result.worldLandmarks[0]??[],width:input.videoWidth,height:input.videoHeight})
              failures=0
            }
            frame=requestAnimationFrame(tick)
          } catch {
            if(++failures>=maxFrameErrors) setStatus('error')
            else frame=requestAnimationFrame(tick)
          }
        }
        frame=requestAnimationFrame(tick)
      } catch {
        if (!closed) setStatus('error')
      }
    }
    void load()
    return ()=>{closed=true;cancelAnimationFrame(frame);dispose?.()}
  },[active,video])
  return status
}
