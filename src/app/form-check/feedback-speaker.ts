export function feedbackSpeaker() {
  let lastTime=-Infinity
  let lastCue=''
  return {
    say(cue:string) {
      if (!('speechSynthesis' in window) || performance.now()-lastTime<3000 || cue===lastCue) return
      const speech=window.speechSynthesis
      const utterance=new SpeechSynthesisUtterance(cue)
      utterance.lang='en-US'
      utterance.voice=speech.getVoices().find(voice=>voice.lang.toLowerCase()==='en-us') ?? null
      speech.cancel()
      speech.speak(utterance)
      lastTime=performance.now()
      lastCue=cue
    },
    stop() {
      if ('speechSynthesis' in window) window.speechSynthesis.cancel()
    },
  }
}

