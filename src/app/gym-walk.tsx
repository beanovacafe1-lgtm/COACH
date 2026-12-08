import type { ReactNode } from 'react'

export default function GymWalk({children}:{children:ReactNode}) {
  return <section className="gym-walk" aria-label="Spotter gym entrance">
    <div className="gym-walk-stage">
      <div className="gym-room" aria-hidden="true">
        <div className="gym-floor"/>
        <div className="gym-depth">
          {Array.from({length:9},(_,index) => <div key={index} className="gym-bay" style={{transform:`translateZ(${-index*240}px)`}}>
            <div className="gym-rig gym-rig-left"><i/><i/><i/></div>
            <div className="gym-rig gym-rig-right"><i/><i/><i/></div>
          </div>)}
        </div>
      </div>
      <div className="gym-walk-copy">{children}</div>
    </div>
  </section>
}
