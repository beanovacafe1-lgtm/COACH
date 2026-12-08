import './style.css'
import './motion.css'
import './gym.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
export const metadata: Metadata = { title: 'Spotter · Motion Lab', description: 'Browser-based movement analysis' }
export default function Layout({children}: {children:ReactNode}) {
  return <html lang="en"><body>{children}</body></html>
}
