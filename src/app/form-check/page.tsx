import type {Metadata} from 'next'
import FormCheck from './form-check'
import './form-check.css'

export const metadata:Metadata = {
  title:'Squat Form Analyzer · Spotter',
  description:'Real-time browser-based bodyweight squat feedback.',
}

export default function FormCheckPage() {
  return <FormCheck/>
}
