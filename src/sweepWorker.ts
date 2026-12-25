import {sweep} from './repeat'
self.onmessage=({data})=>self.postMessage(sweep(data.config,data.label,data.gap))
