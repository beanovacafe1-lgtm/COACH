import assert from 'node:assert/strict'
import test from 'node:test'
import {assignPattern,createCatalog,filterCatalog,normalizeRepDB} from '../src/engines/catalog'
import type {PatternId} from '../src/engines/patternOverrides'

const examples: [string,PatternId|null][]=[
  ['Bodyweight squat','squat'],['Front squat','squat'],['Goblet squat','squat'],['Box squat','squat'],
  ['Romanian deadlift','hinge'],['Barbell good morning','hinge'],['Cable pull through','hinge'],
  ['Reverse lunge','lunge'],['Bulgarian split squat','lunge'],['Step-up','lunge'],
  ['Dumbbell bench press','horizontalPush'],['Floor press','horizontalPush'],['Push-up','horizontalPush'],
  ['Military press','verticalPush'],['Dumbbell shoulder press','verticalPush'],['Arnold press','verticalPush'],
  ['Bent-over row','horizontalPull'],['Seated cable row','horizontalPull'],
  ['Lat pulldown','verticalPull'],['Pull-up','verticalPull'],['Assisted chin-ups','verticalPull'],
  ['Dumbbell biceps curl','elbowFlexion'],['Hammer curls','elbowFlexion'],['EZ-bar curl','elbowFlexion'],
  ['Cable triceps extension','elbowExtension'],['Triceps pressdown','elbowExtension'],['Skull crushers','elbowExtension'],
  ['Cable lateral raise','lateralRaise'],['Dumbbell side raise','lateralRaise'],['Barbell shrug','shrug'],
  ['Standing calf raise','calfRaise'],['Seated heel raises','calfRaise'],['Hip thrust','bridge'],
  ['Glute bridge','bridge'],['Side plank','holdPlank'],['Forearm plank','holdPlank'],
  ['Farmer carry','holdCarry'],['Suitcase walk','holdCarry'],['Dead bug','coreDynamic'],['Bird dog','coreDynamic'],
  ['Reverse crunch','coreDynamic'],['Rowing machine',null],['Upright row',null],['Seated leg curl',null],
  ['Calf stretch',null],['Clean and jerk',null],['Squat to press',null],['Burpees',null],['Leg press',null],
]
test('assigns patterns conservatively across representative names',()=>{
  for(const [name,expected] of examples) assert.equal(assignPattern({key:'test',name,equipment:[],muscles:{primary:[],secondary:[]}}),expected,name)
})

test('validates imported records, strips markup and keeps curated exercise steps',()=>{
  const imports=normalizeRepDB({exercises:[
    {id:'bodyweight-squat',name_en:'<b>Bodyweight squat</b>'},
    {id:'example-raise',name_en:' Example Raise ',equipment:'dumbbell',primary_muscles:['deltoid'],secondary_muscles:['triceps-brachii'],instructions_en:['<b>Lift smoothly.</b>']},
    {id:'../bad',name_en:'Not accepted'},
  ]})
  assert.equal(imports.length,2)
  assert.deepEqual(imports[1].steps,['Lift smoothly.'])
  assert.equal(imports[1].narration,'Step 1. Lift smoothly.')
  const catalog=createCatalog(imports)
  assert.equal(catalog.filter(item=>item.name==='Bodyweight squat').length,1)
  assert.deepEqual(filterCatalog(catalog,{muscle:'shoulders',equipment:'dumbbell',q:'Example'}).map(item=>item.key),['repdb:example-raise'])
})

