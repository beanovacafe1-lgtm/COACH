'use client'

import {useEffect,useState} from 'react'
import {accountClient as db,useAccountSession} from '../engines/account'

export default function InjuryNotice(){
  const owner=useAccountSession()?.user.id
  const [record,setRecord]=useState<{owner:string;hasInjury:boolean}|null>(null)
  useEffect(()=>{
    if(!db||!owner)return
    let alive=true
    db.from('coach_profiles').select('injuries').eq('user_id',owner).maybeSingle().then(({data})=>{
      if(alive)setRecord({owner,hasInjury:!!data?.injuries?.trim()})
    })
    return()=>{alive=false}
  },[owner])
  return record?.owner===owner&&record?.hasInjury
    ? <p role="note">You recorded an injury or movement restriction. COACH cannot diagnose or recommend injury treatment. Check with a qualified clinician before using this guidance.</p>
    : null
}

