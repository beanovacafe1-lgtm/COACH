import type {FormState} from './form/analyzer'
import type {PatternSpec,View} from './form/spec'

export function formSummary(key:string,spec:PatternSpec,view:View,state:FormState) {
  return {
    exercise_key:key,pattern:spec.id,analysis_level:spec.analysisLevel,view,
    reps:state.reps,clean_reps:state.cleanReps,form_score:state.score,
    hold_seconds:spec.mode==='hold'?state.holdSeconds:null,
    best_hold_seconds:spec.mode==='hold'?state.bestHoldSeconds:null,
    mistakes:Object.fromEntries(Object.entries(state.mistakes).filter(([,count])=>count>0).map(([issue,count])=>[spec.id+'.'+issue,count])) as Record<string,number>,
  }
}
export type FormSummary=ReturnType<typeof formSummary>

