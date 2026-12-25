// @vitest-environment jsdom
import {readFileSync} from 'node:fs'
import {afterEach,beforeEach,expect,test,vi} from 'vitest'
import {cleanup,fireEvent,render,screen,waitFor,within} from '@testing-library/react'
import App from '../src/App'
import {analyze} from '../src/solver'

// jsdom has no Worker or modal dialog. The stand-in runs the same solver code.
class LocalWorker{
  onmessage?:(e:{data:unknown})=>void
  live=true
  postMessage(d:any){setTimeout(()=>this.live&&this.onmessage?.({data:analyze(d.config,d.fields)}))}
  terminate(){this.live=false}
}
beforeEach(()=>{
  vi.stubGlobal('Worker',LocalWorker)
  vi.stubGlobal('fetch',async()=>new Response(readFileSync('public/comparison.csv','utf8')))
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
  const n=readFileSync('public/comparison.csv','utf8').trim().split('\n').length-1
  render(<App/>)
  press('How it works')
  await screen.findByText(`${n} of ${n}`)
})
