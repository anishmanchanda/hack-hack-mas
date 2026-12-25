// Optional walk-through in installed Google Chrome: BROWSER=1 ./test.sh
import assert from 'node:assert/strict'
import {spawn} from 'node:child_process'
import {chromium} from 'playwright'

const port=process.env.TEST_PORT||'10229',url=`http://localhost:${port}`
const server=spawn(process.execPath,['node_modules/vite/bin/vite.js','preview','--host','127.0.0.1','--port',port,'--strictPort'],{stdio:'inherit'})
let browser
try{
  for(let i=0;;i++){
    if(await fetch(url).then(r=>r.ok,()=>false)) break
    assert(i<50,'demo server did not start')
    await new Promise(r=>setTimeout(r,200))
  }
  browser=await chromium.launch({channel:'chrome'})
  const page=await browser.newPage({viewport:{width:1280,height:900}})
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  await page.goto(url)
  await page.getByRole('button',{name:'Cut after column 2 at pocket 2'}).click()
  await page.getByText('Lost').first().waitFor()
  await page.getByRole('button',{name:'Try every piece'}).click()
  await page.getByText('148 of 265').waitFor()
  await page.getByRole('dialog').getByRole('button',{name:'Fewest stamps'}).click()
  await page.getByText('5 stamps needed').waitFor()
  await page.getByRole('button',{name:'Show proof'}).click()
  await page.getByRole('button',{name:'Export layout'}).click()
  const saved=page.waitForEvent('download')
  await page.getByRole('button',{name:'Download PDF'}).click()
  assert.equal((await saved).suggestedFilename(),'cut-strip.pdf')
  assert.deepEqual(errors,[])
  console.log('Browser walk-through passed')
}finally{
  await browser?.close()
  server.kill()
}
