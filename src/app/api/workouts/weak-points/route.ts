import {loadCatalog} from '../../../../engines/catalog'
import {trainingClient,trainingSignals} from '../../../../engines/training-data'

export async function GET(request:Request) {
  const db=await trainingClient(request)
  if(!db) return Response.json({error:'Sign in to see training suggestions.'},{status:401})
  const localDate=new URL(request.url).searchParams.get('date')
  const now=localDate&&/^\d{4}-\d{2}-\d{2}$/.test(localDate)?new Date(localDate+'T12:00:00'):new Date()
  if(!Number.isFinite(now.getTime())) return Response.json({error:'Invalid date.'},{status:400})
  const data=await trainingSignals(db,await loadCatalog(),now)
  if(!data) return Response.json({error:'Could not load training suggestions.'},{status:503})
  return Response.json(data,{headers:{'Cache-Control':'private, no-store'}})
}

