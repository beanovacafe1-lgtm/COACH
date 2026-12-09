import { useRef, useState, type CSSProperties } from 'react'
import { Activity, ArrowLeft, ArrowRight, Cable, Dumbbell, Weight } from 'lucide-react'

type WallExercise = {key:string; name:string; equipment:string}

function EquipmentIcon({equipment}:{equipment:string}) {
  const name=equipment.toLowerCase()
  const Icon=name.includes('cable') ? Cable : name.includes('kettlebell') ? Weight
    : name.includes('bodyweight') || !name ? Activity : Dumbbell
  return <Icon aria-hidden="true" size={24}/>
}

export default function ExerciseWall({items,label,initialIndex,onOpen,registerButton}:{
  items:WallExercise[]
  label:string
  initialIndex:number
  onOpen:(key:string)=>void
  registerButton:(key:string,button:HTMLButtonElement|null)=>void
}) {
  const lastColumn=Math.ceil(items.length/2)-1
  const [position,setPosition]=useState(Math.floor(Math.max(0,initialIndex)/2))
  const column=Math.min(position,lastColumn)
  const start=Math.max(0,column-1)*2
  const cards=items.slice(start,(column+2)*2)
  const drag=useRef<{id:number;x:number;y:number;turned:boolean}|null>(null)

  function turn(direction:number) {
    setPosition(previous=>Math.max(0,Math.min(lastColumn,previous+direction)))
  }

  return <div className="exercise-wall" aria-label={label} role="region">
    <div className="exercise-wall-stage"
      onPointerDown={event=>{
        if (event.isPrimary && event.button===0) drag.current={id:event.pointerId,x:event.clientX,y:event.clientY,turned:false}
      }}
      onPointerMove={event=>{
        const gesture=drag.current
        if (!gesture || gesture.id!==event.pointerId) return
        const dx=event.clientX-gesture.x
        if (Math.abs(dx)<38 || Math.abs(dx)<Math.abs(event.clientY-gesture.y)) return
        if (!gesture.turned) event.currentTarget.setPointerCapture(event.pointerId)
        gesture.turned=true
        gesture.x=event.clientX
        gesture.y=event.clientY
        turn(dx<0?1:-1)
      }}
      onPointerUp={()=>{drag.current=null}}
      onPointerCancel={()=>{drag.current=null}}
      onPointerLeave={event=>{if (!event.currentTarget.hasPointerCapture(event.pointerId)) drag.current=null}}>
      <ul className="exercise-wall-cards">
        {cards.map((item,offset)=>{
          const index=start+offset
          return <li key={item.key} style={{
            '--wall-column':Math.floor(index/2)-column,
            '--wall-depth':Math.floor(index/2)===column ? '0px' : '-65px',
            '--wall-row':index%2,
          } as CSSProperties}>
            <button type="button" ref={node=>registerButton(item.key,node)} onClick={()=>onOpen(item.key)}>
              <span className="exercise-wall-icon"><EquipmentIcon equipment={item.equipment}/></span>
              <strong>{item.name}</strong>
              {item.equipment && <small>{item.equipment}</small>}
            </button>
          </li>
        })}
      </ul>
      <div className="exercise-wall-controls">
        <button type="button" aria-label="Turn left" disabled={column===0} onClick={()=>turn(-1)}><ArrowLeft aria-hidden="true" size={18}/></button>
        <span aria-live="polite">{column+1} / {lastColumn+1}</span>
        <button type="button" aria-label="Turn right" disabled={column===lastColumn} onClick={()=>turn(1)}><ArrowRight aria-hidden="true" size={18}/></button>
      </div>
    </div>
    {lastColumn>0 && <p className="exercise-wall-hint">Drag or use the arrows to turn the room.</p>}
  </div>
}
