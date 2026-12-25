import {writeFileSync} from 'node:fs'
import {defaults as c, makeFields, sample} from '../src/model'
import {analyze} from '../src/solver'
import {printPage} from '../src/print'
import {tolerance} from '../src/repeat'
const before=makeFields(c,sample),result=analyze(c,before)
console.log('Sample',result)
writeFileSync('public/sample-original.pdf',await printPage(c,sample,before))
const after=makeFields(c,sample,result.stamps)
writeFileSync('public/sample-optimized.pdf',await printPage(c,sample,after,false,tolerance(c,after)))
