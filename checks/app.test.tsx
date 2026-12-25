// @vitest-environment jsdom
import {readFileSync} from 'node:fs'
import {afterEach,beforeEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react'
import load from 'highs'
import App from '../src/App'
import {sweep} from '../src/repeat'
import {analyze} from '../src/solver'
import {compareSplit} from '../src/split'

const highs=await load()

// jsdom has no Worker or modal dialog. The stand-in runs the same solver code.
class LocalWorker{
  onmessage?:(e:{data:unknown})=>void
  live=true
  constructor(private url:URL|string){}
  run(d:any){
    const url=String(this.url)
    return url.includes('split')?compareSplit(highs,d.config,d.label,d.blocked):url.includes('sweep')?sweep(d.config,d.label,d.gap):analyze(d.config,d.fields)
  }
  postMessage(d:any){setTimeout(()=>this.live&&this.onmessage?.({data:this.run(d)}))}
  terminate(){this.live=false}
}
beforeEach(()=>{
  vi.stubGlobal('Worker',LocalWorker)
  vi.stubGlobal('fetch',async(url:string)=>new Response(readFileSync('public/'+url,'utf8')))
  HTMLDialogElement.prototype.showModal=function(){this.open=true}
  HTMLDialogElement.prototype.close=function(){this.open=false}
})
afterEach(()=>{cleanup();vi.unstubAllGlobals()})
const press=(name:string|RegExp)=>fireEvent.click(screen.getByRole('button',{name}))
const ready=()=>waitFor(()=>expect(screen.getByRole('button',{name:'Try every piece'}).hasAttribute('disabled')).toBe(false))
const rows=()=>screen.getAllByRole('row').slice(1).map(r=>r.textContent)

test('the demo path: cut, try every piece, solve, prove, break it',async()=>{
  render(<App/>)
  await ready()
  press('Cut after column 2 at pocket 2')
  expect(rows()).toHaveLength(2)
  expect(rows()[0]).toContain('Lost')
  press('Try every piece')
  screen.getByText('148 of 265')
  press('Replay worst piece')
  expect(rows().some(r=>r!.includes('Worst'))).toBe(true)
  press('Fewest stamps')
  await screen.findByText('5 stamps needed')
  await screen.findByText(/Checked all 265 pieces/)
  press('Show proof')
  screen.getByText('Each color is a separate allowed piece.')
  press('Cut after column 2 at pocket 2')
  expect(rows()).toHaveLength(2)
  expect(rows().join()).not.toContain('Lost')
  press('Undo cut')
  expect(rows()).toHaveLength(1)
})
test('single-tablet sales need every pocket',async()=>{
  render(<App/>)
  await ready()
  press('Fewest stamps')
  press('Decrease minimum')
  await screen.findByText('10 stamps needed')
  screen.getByText(/Single tablets can be sold/)
})
test('no visual proof is claimed when there is none',async()=>{
  render(<App/>)
  await ready()
  press('Increase minimum')
  await ready()
  press('Fewest stamps')
  await screen.findByText('4 stamps needed')
  screen.getByText(/exhaustive search/)
  expect(screen.queryByRole('button',{name:'Show proof'})).toBeNull()
})
test('a pocket too small for the text is reported',async()=>{
  render(<App/>)
  await ready()
  press('Edit strip')
  fireEvent.change(screen.getByLabelText('Width · mm'),{target:{value:'12'}})
  await ready()
  screen.getByText('Full stamp won’t fit')
  press('Fewest stamps')
  await screen.findByText(/The minimum is theoretical/)
})
test('rescue label stays locked until text is confirmed',async()=>{
  render(<App/>)
  press('Rescue label')
  const dialog=within(screen.getByRole('dialog'))
  const save=dialog.getByRole('button',{name:'Download rescue PDF'})
  for(const k of ['Name','Strength','Batch','Expiry']) fireEvent.change(dialog.getByLabelText(k),{target:{value:'A1'}})
  expect(save.hasAttribute('disabled')).toBe(true)
  fireEvent.click(dialog.getByRole('checkbox'))
  expect(save.hasAttribute('disabled')).toBe(false)
  fireEvent.change(dialog.getByLabelText('Batch'),{target:{value:'A2'}})
  expect(save.hasAttribute('disabled')).toBe(true)
})
test('solver agreement shown on the page is counted from the saved file',async()=>{
  render(<App/>)
  press('How it works')
  for(const file of ['comparison.csv','split-comparison.csv']){
    const n=readFileSync('public/'+file,'utf8').trim().split('\n').length-1
    await screen.findByText(`${n} of ${n}`)
  }
})

test('repeating print: the worst shift on screen matches the sweep',async()=>{
  render(<App/>)
  await ready()
  press('Show Repeating print')
  const worst=await screen.findByRole('button',{name:'Worst shift'})
  const top=screen.getByText(/Over all shifts/).textContent!.match(/to (\d+) of/)![1]
  fireEvent.click(worst)
  await screen.findByText(top+' of 265 pieces lose a detail')
})
test('stamps survive a small slip and fail after a large one',async()=>{
  render(<App/>)
  await ready()
  press('Fewest stamps')
  await screen.findByText('±4.2 mm')
  const slide=(v:string)=>fireEvent.change(screen.getByLabelText('Print shift across'),{target:{value:v}})
  slide('4.2')
  await screen.findByText('0 of 265 pieces lose a detail')
  slide('6')
  await waitFor(()=>expect(screen.getByText(/pieces lose a detail/).textContent).not.toMatch(/^0 /))
})
test('split label works on the slim strip where a whole stamp does not fit',async()=>{
  render(<App/>)
  fireEvent.change(screen.getByLabelText('Sample strip'),{target:{value:'2x5x22x12'}})
  await ready()
  press('Split the label')
  await screen.findByText(/Checked all 265 pieces/)
  screen.getByText('Does not fit')
  press('Show 2.0 mm letters')
  await screen.findByText(/lines at 2.0 mm letters/)
  press('Keep pocket 2 clear')
  await screen.findByText(/lines at 1.3 mm letters/)
  press('Back to 1.4 mm letters')
  await screen.findByText(/No split layout to show/)
})
