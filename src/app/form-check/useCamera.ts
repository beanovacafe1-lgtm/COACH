import {useCallback,useEffect,useRef,useState} from 'react'

export function useCamera() {
  const video=useRef<HTMLVideoElement>(null)
  const stream = useRef<MediaStream|null>(null)
  const revision = useRef(0)
  const [status,setStatus] = useState<'idle'|'loading'|'live'>('idle')
  const [error,setError] = useState('')
  const release = useCallback(()=>{
    revision.current++
    stream.current?.getTracks().forEach(track=>track.stop())
    stream.current=null
    if (video.current) video.current.srcObject=null
  },[])
  useEffect(()=>release,[release])
  function stop() {
    release()
    setStatus('idle')
  }
  async function start() {
    release()
    setError('')
    setStatus('loading')
    const request = revision.current
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw Error('unsupported')
      const input = await navigator.mediaDevices.getUserMedia({
        audio:false,video:{width:{ideal:960},height:{ideal:540},facingMode:'user'},
      })
      if (revision.current!==request || !video.current) {
        input.getTracks().forEach(track=>track.stop())
        return
      }
      stream.current=input
      video.current.srcObject=input
      await video.current.play()
      if (revision.current===request) setStatus('live')
    } catch (error) {
      if (revision.current!==request) return
      stop()
      const name = error instanceof DOMException ? error.name : ''
      setError(name==='NotAllowedError' ? 'Allow camera access in your browser, then try again.' :
        name==='NotFoundError' ? 'No camera was found. Connect a camera and try again.' :
        name==='NotReadableError' ? 'The camera is busy or unavailable. Close other apps using it and try again.' :
        'Camera unavailable. Open COACH in a browser with camera access.')
    }
  }
  return [video,status,error,start,stop] as const
}



