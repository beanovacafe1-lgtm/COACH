type Exercise = {
  label: string
  joint: 'knee' | 'elbow' | 'hip'
  start: number
  turn: number
  setup: string
  lower: string
  return: string
}

export const exercises = {
  squat: {label:'Squat', joint:'knee', start:155, turn:115, setup:'Show your hip, knee, and ankle from the side.', lower:'Bend your knees and lower within a comfortable range.', return:'Stand back up with control.'},
  curl: {label:'Biceps curl', joint:'elbow', start:145, turn:85, setup:'Show your shoulder, elbow, and wrist from the side.', lower:'Curl up within a comfortable range.', return:'Lower your hand with control.'},
  pushup: {label:'Push-up', joint:'elbow', start:150, turn:105, setup:'Set the camera low and to your side so your whole body fits in frame.', lower:'Bend your elbows and lower within a comfortable range.', return:'Press back up with control.'},
  bench: {label:'Dumbbell bench press', joint:'elbow', start:150, turn:105, setup:'Film from the side with your shoulder, elbow, and wrist visible.', lower:'Lower the weights with control.', return:'Press the weights back up.'},
  deadlift: {label:'Romanian deadlift', joint:'hip', start:155, turn:125, setup:'Film from the side with your shoulder, hip, and knee visible.', lower:'Move your hips back with a slight knee bend.', return:'Stand tall by bringing your hips forward.'},
  lunge: {label:'Reverse lunge', joint:'knee', start:155, turn:115, setup:'Face sideways and keep your front leg closest to the camera.', lower:'Step back and bend both knees.', return:'Press through your front foot to stand.'},
  row: {label:'One-arm dumbbell row', joint:'elbow', start:145, turn:100, setup:'Film the working arm from the side. Keep the shoulder, elbow, and wrist visible.', lower:'Pull your elbow toward your hip.', return:'Lower the dumbbell with control.'},
} satisfies Record<string,Exercise>

export type ExerciseId = keyof typeof exercises
export type Coaching = {
  phase: 'setup' | 'outbound' | 'return'
  count: number
  since: number | null
  last: number | null
  minimum: number | null
  cue: string
}

export const initialCoaching: Coaching = {phase:'setup', count:0, since:null, last:null, minimum:null, cue:''}

export function coachFrame(config: Exercise, state: Coaching, value: number | null, time: number): Coaching {
  if (value === null) {
    return {...initialCoaching, count: state.count, cue: 'Tracking limited. ' + config.setup}
  }
  if (state.last !== null && (time <= state.last || time - state.last > 450)) {
    state = {...initialCoaching, count:state.count}
  }
  const reached = state.phase === 'outbound' ? value <= config.turn : value >= config.start
  const since = reached ? state.since ?? time : null
  const minimum = state.phase === 'outbound' ? Math.min(state.minimum ?? value, value) : null
  const partial = minimum !== null && minimum > config.turn && minimum < config.start - 10 && value - minimum >= 15
  const cue = partial ? 'You turned around early. Use a little more range on the next rep if it feels comfortable.' : state.phase === 'setup' ? 'Get into the starting position.' : state.phase === 'outbound' ? config.lower : config.return
  if (since === null || time - since < 150) return {...state, since, last:time, minimum: partial && value >= config.start ? null : minimum, cue}
  const phase = state.phase === 'outbound' ? 'return' : 'outbound'
  const count = state.count + (state.phase === 'return' ? 1 : 0)
  return {phase, count, since:null, last:time, minimum:null, cue:phase === 'return' ? config.return : config.lower}
}





