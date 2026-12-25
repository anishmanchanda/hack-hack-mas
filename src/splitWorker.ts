import load from 'highs'
import wasm from 'highs/runtime?url'
import {compareSplit} from './split'
const highs=load({locateFile:()=>wasm})
self.onmessage=async({data})=>self.postMessage(compareSplit(await highs,data.config,data.label,data.blocked))
