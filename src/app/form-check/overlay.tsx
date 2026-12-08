import type {RefObject} from 'react'
import {inFrame,type Frame} from './rules/squatRules'

const bones=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],
  [23,25],[25,27],[27,29],[29,31],[24,26],[26,28],[28,30],[30,32]]

export function drawPose(canvas:HTMLCanvasElement|null, frame:Frame, flagged:number[], clear:boolean) {
  if (!canvas || !frame.width || !frame.height) return
  if (canvas.width!==frame.width) canvas.width=frame.width
  if (canvas.height!==frame.height) canvas.height=frame.height
  const ctx=canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0,0,canvas.width,canvas.height)
  if (clear) return
  const known=new Set(flagged)
  const points=frame.image
  ctx.lineWidth=3
  ctx.lineCap='round'
  for (const [a,b] of bones) {
    if (!inFrame(points[a]) || !inFrame(points[b])) continue
    ctx.strokeStyle=known.has(a)||known.has(b)?'#ff5d62':'#42eb8e'
    ctx.beginPath()
    ctx.moveTo(points[a].x*canvas.width,points[a].y*canvas.height)
    ctx.lineTo(points[b].x*canvas.width,points[b].y*canvas.height)
    ctx.stroke()
  }
  for (const i of new Set(bones.flat())) {
    if (!inFrame(points[i])) continue
    ctx.fillStyle=known.has(i)?'#ff5d62':'#42eb8e'
    ctx.beginPath()
    ctx.arc(points[i].x*canvas.width,points[i].y*canvas.height,4,0,2*Math.PI)
    ctx.fill()
  }
}

export default function Overlay({canvas}:{canvas:RefObject<HTMLCanvasElement|null>}) {
  return <canvas ref={canvas} aria-hidden="true"/>
}

