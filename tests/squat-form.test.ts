import {test} from 'node:test'
import assert from 'node:assert/strict'
import {analyzeSquat,initialSquat,type Frame,type View} from '../src/app/form-check/rules/squatRules'

function side(pos:'up'|'deep'|'shallow', fault?:'lean'|'heels'):Frame {
  const image:Frame['image']=Array.from({length:33},()=>({x:0,y:0,visibility:0}))
  const put=(i:number,x:number,y:number)=>image[i]={x,y,visibility:.95}
  const low=pos!=='up'
  put(11,fault==='lean'?.69:low?.44:.50,low?.52:.27)
  put(23,low?.36:.50,low?.58:.48)
  put(25,pos==='deep'?.59:low?.47:.50,low?.66:.68)
  put(27,.50,.85)
  put(29,.47,fault==='heels'?.83:.90)
  put(31,.57,.90)
  return {image,world:[],width:600,height:600}
}

function front(down:boolean):Frame {
  const image:Frame['image']=Array.from({length:33},()=>({x:0,y:0,visibility:0}))
  const world:Frame['world']=[]
  for (const [offset,x] of [[0,.36],[1,.64]]) {
    const knee=down?x+(offset===0?.095:-.095):x
    image[11+offset]={x,y:.29,visibility:1}
    image[23+offset]={x,y:down?.58:.48,visibility:1}
    image[25+offset]={x:knee,y:.67,visibility:1}
    image[27+offset]={x,y:.88,visibility:1}
    world[23+offset]={x,y:down?.62:.48,z:0}
    world[25+offset]={x:knee,y:.67,z:down?-.22:0}
    world[27+offset]={x,y:.88,z:0}
  }
  return {image,world,width:600,height:600}
}

function hold(start:ReturnType<typeof initialSquat>,frame:Frame,view:View='side',frames=16) {
  let state=start
  for(let i=0;i<frames;i++) state=analyzeSquat(state,frame,view)
  return state
}

test('counts a stable, completed rep once and ignores angle jitter while standing',()=>{
  const standing=hold(initialSquat(),side('up'))
  const down=hold(standing,side('deep'))
  assert.equal(down.reps,0)
  const finished=hold(down,side('up'))
  assert.equal(finished.reps,1)
  assert.equal(finished.clean,1)
  assert.equal(hold(finished,side('up')).reps,1)
})

test('records a shallow squat once, at the completed rep',()=>{
  const down=hold(hold(initialSquat(),side('up')),side('shallow'))
  assert.equal(down.totals.depth,0)
  const finished=hold(down,side('up'))
  assert.equal(finished.reps,1)
  assert.equal(finished.totals.depth,1)
})

test('flags heel lift and excessive lean from the side',()=>{
  const up=hold(initialSquat(),side('up'))
  const heels=hold(up,side('deep','heels'))
  assert.ok(heels.joints.includes(29))
  const lean=hold(up,side('deep','lean'))
  assert.ok(lean.joints.includes(11))
})

test('checks medial knee drift only in front view and uses 3D knee angle for reps',()=>{
  const down=hold(hold(initialSquat(),front(false),'front'),front(true),'front')
  assert.deepEqual(down.joints,[25,26])
  const finished=hold(down,front(false),'front')
  assert.equal(finished.reps,1)
  assert.equal(finished.totals.knees,1)
  assert.equal(finished.totals.depth,0)
})

test('drops a partial rep when landmarks disappear',()=>{
  const down=hold(hold(initialSquat(),side('up')),side('deep'))
  const lost=analyzeSquat(down,{...side('up'),image:[]},'side')
  assert.equal(lost.visible,false)
  assert.equal(hold(lost,side('up')).reps,0)
})

