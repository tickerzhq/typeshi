import {readFileSync as read,writeFileSync as write} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {resolve} from 'node:path'
const {initSync,transpile}=await import(pathToFileURL(resolve(process.argv[2])))
initSync({module:read(process.argv[3])})
const out=JSON.parse(transpile(read('gate.shi','utf8'),true))
if(!out.ok||out.diags.length)throw Error(JSON.stringify(out.diags))
const body=out.rust.match(/pub fn accept\([^)]*\) -> bool \{([^}]+)\}/)[1].trim()
if(body!=='proposal && selected < base && selected < fixed')throw Error('Check gate against Lean before changing it')
write('gate.js','function accept(base,selected,fixed,proposal){return '+body+'}\n')
