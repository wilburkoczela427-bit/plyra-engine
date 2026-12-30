import {readFileSync} from 'node:fs'
import {analyzeExposure,simulate} from './scanner.js'
const input=JSON.parse(readFileSync('window.json'))
console.log(analyzeExposure(input).observed)
console.log(simulate(input,'widen',{n:1}))
