import './style.css'
import './motion.css'
import './gym.css'
import type { Metadata } from 'next'
import type { ReactNode } from 'react'
export const metadata: Metadata = { title: 'Spotter · Motion Lab', description: 'Browser-based movement analysis' }
export default function Layout({children}: {children:ReactNode}) {
  return <html lang="en"><body>
    <aside className="site-training-notice" aria-label="Training safety">
      Spotter is for people without injuries. If you are injured or have pain, speak with a qualified healthcare professional before exercising.
    </aside>
    {children}
  </body></html>
}
