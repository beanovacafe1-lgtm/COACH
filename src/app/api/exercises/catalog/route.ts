import {z} from 'zod'
import {catalogLevels,equipmentTags,filterCatalog,loadCatalog} from '../../../../engines/catalog'
import {muscles} from '../../../../engines/learning'
import {patternIds} from '../../../../engines/patternOverrides'

const filters=z.object({
  q:z.string().trim().max(100).optional(),
  muscle:z.enum(musclesKeys()).optional(),
  equipment:z.enum(equipmentTags).optional(),
  pattern:z.enum([...patternIds,'limited']).optional(),
  level:z.enum(catalogLevels).optional(),
}).refine(query=>Object.values(query).some(Boolean))
function musclesKeys() {return Object.keys(muscles) as (keyof typeof muscles)[]}

export async function GET(request:Request) {
  const query=filters.safeParse(Object.fromEntries(new URL(request.url).searchParams))
  if (!query.success) return Response.json({error:'Invalid catalog filters.'},{status:400})
  const entries=filterCatalog(await loadCatalog(),query.data)
  return Response.json({entries:entries.slice(0,150)})
}

