'use client'

import Link from 'next/link'
import { Activity } from 'lucide-react'
import type { ReactNode } from 'react'

type TrainingTab = 'lab' | 'learning' | 'account' | 'workout' | 'progress'
export default function TrainingHeader({active,onSelect,children}:{active:TrainingTab;onSelect?:(tab:'lab'|'learning')=>void;children?:ReactNode}) {
  return <header className="top training-header">
    <Link className="brand" href="/"><Activity size={24}/> COACH</Link>
    <nav className="top-nav training-nav" data-tab={active} aria-label="Training sections">
      {(['lab','learning'] as const).map(tab => {
        const label = tab === 'lab' ? 'Motion Lab' : 'Learning'
        return onSelect
          ? <button key={tab} type="button" aria-pressed={active === tab} onClick={() => onSelect(tab)}>{label}</button>
          : <Link key={tab} href={tab === 'lab' ? '/#movement-capture' : '/#learning'}>{label}</Link>
      })}
      <Link href="/workout" aria-current={active === 'workout' ? 'page' : undefined}>Workout</Link>
      <Link href="/progress" aria-current={active === 'progress' ? 'page' : undefined}>Progress</Link>
      <Link href="/account" aria-current={active === 'account' ? 'page' : undefined}>My training</Link>
    </nav>
    {children}
  </header>
}




