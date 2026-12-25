import {analyze} from './solver'
self.onmessage=({data})=>self.postMessage(analyze(data.config,data.fields))
