import type { CSSProperties } from 'react'

const letters = [
  {letter:'S', x:121, joints:'-32,-78 -17,-98 24,-85 31,-61'},
  {letter:'p', x:207, joints:'-29,-57 -4,-74 29,-50 16,-27'},
  {letter:'o', x:293, joints:''},
  {letter:'t', x:372, joints:'-18,-83 4,-100 4,-48 25,-20'},
  {letter:'t', x:435, joints:'-23,-54 1,-73 17,-49 11,-22'},
  {letter:'e', x:510, joints:'-28,-48 -5,-64 27,-46 7,-18'},
  {letter:'r', x:586, joints:'-21,-54 0,-72 23,-63 9,-40'},
]

export default function SpotterWordmark() {
  return <h1 className="spotter-wordmark" aria-label="Spotter">
    <svg viewBox="0 0 710 278" aria-hidden="true" focusable="false">
      <path className="spotter-frame" d="M50 72V39H83 M627 39H660V72 M50 202V235H83 M627 235H660V202"/>
      <path className="spotter-scan" d="M65 44H645"/>
      {letters.map(({letter,x,joints},index)=><g key={x} transform={`translate(${x} 180)`} style={{'--spotter-delay':`${index*115}ms`} as CSSProperties}>
        <text className="spotter-letter" textAnchor="middle">{letter}</text>
        {joints ? <g className="spotter-tracking">
          <polyline points={joints} pathLength="1"/>
          {joints.split(' ').map(point=>{
            const [cx,cy]=point.split(',')
            return <circle key={point} cx={cx} cy={cy} r="4"/>
          })}
        </g> : <g className="spotter-target">
          <circle cx="0" cy="-42" r="55" strokeDasharray="4 7"/>
          <circle cx="0" cy="-42" r="48" opacity=".55"/>
          <g className="spotter-pose">
            <path d="M4-61L-8-44L7-35L-6-17M-8-44L15-51L24-41M7-35Q-8-36-8-25"/>
            <circle cx="7" cy="-69" r="6"/>
            <circle cx="-8" cy="-44" r="3"/>
            <circle cx="7" cy="-35" r="3"/>
            <text x="18" y="-22">90°</text>
          </g>
        </g>}
      </g>)}
    </svg>
  </h1>
}
