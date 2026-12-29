import {readFileSync} from 'node:fs'
import {describe,markdown,standalone} from '../src/exposure.js'
const data=JSON.parse(readFileSync(process.argv[2]||'examples/window.json','utf8'))
const report=describe(data.input??data,data.previous)
console.log(process.argv.includes('--html')?standalone(report):markdown(report))
