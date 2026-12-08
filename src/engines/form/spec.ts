import type {PatternId} from '../patternOverrides'
import type {Frame, View} from '../../app/form-check/rules/squatRules'
import type {CheckId} from './checks'

export type JointPair=readonly [readonly [number,number,number],readonly [number,number,number]]
export type PatternSpec={
  id:PatternId|'limited';mode:'reps'|'hold';analysisLevel:'full'|'partial'|'limited';
  views:readonly View[];recommendedView:View;cameraGuide:string;
  primary:{landmarks:JointPair;startAngle:number;turnAngle:number;direction:'flex'|'extend'};
  bilateral:boolean;requiredLandmarks:readonly number[];checks:readonly CheckId[];
  holdTargetSeconds?:number;notChecked:readonly string[];
}
export type {Frame,View}

