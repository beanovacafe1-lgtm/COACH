import {readdirSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {join} from 'node:path'

const tests=readdirSync('tests',{recursive:true}).filter(file=>file.endsWith('.test.ts')).map(file=>join('tests',file))
const result=spawnSync(process.execPath,['--import','tsx','--test',...tests],{stdio:'inherit'})
process.exitCode=result.status ?? 1

