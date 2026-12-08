'use client'

import { createClient, type Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'

const url = process.env.NEXT_PUBLIC_SUPABASE_URL
const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
export const accountClient = url && key ? createClient(url,key) : null

export function useAccountSession() {
  const [session,setSession] = useState<Session|null>(null)
  useEffect(() => {
    if (!accountClient) return
    const { data } = accountClient.auth.onAuthStateChange((_event,current) => setSession(current))
    return () => data.subscription.unsubscribe()
  },[])
  return session
}

