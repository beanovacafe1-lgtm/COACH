export const sources = {
  NASM: {name:'National Academy of Sports Medicine', title:'The Biomechanics of the Squat: What Personal Trainers Need to Know', url:'https://www.nasm.org/resource-center/blog/training/biomechanics-of-the-squat'},
  ACE: {name:'American Council on Exercise', title:'Exercise Library: Bodyweight Squat', url:'https://www.acefitness.org/resources/everyone/exercise-library/135/bodyweight-squat/'},
  NSCA: {name:'National Strength and Conditioning Association', title:'Essentials of Strength Training and Conditioning, 5th Edition', companion:'https://www.nsca.com/contentassets/116c55d64e1343d2b264e05aaf158a91/basics_of_strength_and_conditioning_manual.pdf#page=50', url:'https://www.nsca.com/certification/cscs/essentials-of-strength-training-and-conditioning-5th-edition/'},
  ACSM: {name:'American College of Sports Medicine', title:'ACSM’s Guidelines for Exercise Testing and Prescription', url:'https://acsm.org/education-resources/books/guidelines-exercise-testing-prescription/'},
} as const

// For another exercise, add its rules module and map each cue to its source keys here.
export const squatSources = {
  knees:['NASM'], lean:['NASM','NSCA'], depth:['NSCA','ACE'], heels:['NASM'],
  good:['NASM','ACE','NSCA'], safety:['ACSM'],
} as const

export type SourceKey = keyof typeof sources


import type {CheckId} from '../../../engines/form/checks'

// Principles come from the referenced technique guidance. COACH implements its own cues and estimates.
export const formSources:Record<CheckId,readonly SourceKey[]>={
  depthReached:['NSCA','ACE'], rangeOfMotion:['ACE','NSCA'], lockout:['NSCA'], torsoLean:['NASM','NSCA'],
  straightLine:['ACE'], kneeInward:['NASM'], heelLift:['NASM'], elbowFlare:['ACE','NSCA'],
  upperArmDrift:['ACE','NSCA'], shoulderShrug:['ACE'], momentumSwing:['NSCA'], leftRightSymmetry:['NASM'],
  hipLevel:['ACE'], shoulderLevel:['ACE'], lateralLean:['ACE'], wristOverElbow:['NSCA'], limbExtension:['ACE'],
  hipExtension:['NSCA'], tempoTooFast:['NSCA'], noElbowBend:['ACE'],
}

