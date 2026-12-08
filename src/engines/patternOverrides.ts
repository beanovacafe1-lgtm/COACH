export const patternIds = ['squat','hinge','lunge','horizontalPush','verticalPush','horizontalPull','verticalPull','elbowFlexion','elbowExtension','lateralRaise','shrug','calfRaise','bridge','holdPlank','holdCarry','coreDynamic'] as const
export type PatternId = typeof patternIds[number]

export const patternOverrides: Partial<Record<string,PatternId|null>> = {
  'coach:bodyweight-squat':'squat',
  'coach:farmer-carry':'holdCarry',
  'coach:bird-dog':'coreDynamic',
  'coach:side-lying-leg-adduction':null,
  'coach:dead-bug':'coreDynamic',
}

