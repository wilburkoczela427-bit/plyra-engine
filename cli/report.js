import {readFileSync} from 'node:fs'
import {analyze} from '../src/engine.js'
console.log(JSON.stringify(analyze(JSON.parse(readFileSync(process.argv[2]||'examples/mainnet.json'))),null,2))