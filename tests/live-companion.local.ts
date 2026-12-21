import test from 'node:test'
import assert from 'node:assert/strict'
import { beginCompanion } from '../scripts/live-companion.ts'
import { change, fresh, type Workspace } from '../src/objective/workspace.ts'

const goal='Arrange the new instrument workshop'
async function owner(){
  const now=Date.now(),signal=new AbortController().signal
  let state=await change(fresh(now),{kind:'new',goal:'Other project P-191',criterion:'A private report'},now,signal)
  state=await change(state,{kind:'new',goal,criterion:''},now,signal)
  state=await change(state,{kind:'addNote',text:'Instrument workshop secret Q-903.'},now,signal)
  const project=state.selected!
  const book={workspace:()=>structuredClone(state),saveWorkspace:(next:Workspace)=>{state=next}}
  const session=await beginCompanion(book,project,true)
  const page=session.page
  page.setDefaultTimeout(5000)
  async function code(){
    const field=page.locator('output')
    await field.waitFor()
    const value=await field.innerText()
    assert.match(value,/^\d{6}$/)
    return value
  }
  return {session,book,page,code}
}

test('Live workspace · no scope before owner confirmation, stale edits, fresh read and page closure',async()=>{
  const {session,book,page,code}=await owner()
  try{
    const open=()=>page.getByRole('button',{name:'Open project'}).click()
    await open()
    await page.getByText(/No current view/).waitFor()
    assert(!await page.getByText(goal).count())
    await session.approve(await code())
    await open()
    await page.getByText(goal).waitFor()
    assert(!/Q-903|P-191/.test(await page.content()))
    const criterion=page.getByLabel('What would count as success?')
    await criterion.fill('Room with a keyboard')
    await page.getByRole('button',{name:'Confirm success criterion'}).click()
    await page.getByText('Saved on your node.').waitFor()
    assert.equal(book.workspace().goals[1].criterion,'Room with a keyboard')
    const revised=book.workspace()
    revised.goals[1].criterion='Keyboard and microphones'
    book.saveWorkspace(revised)
    await page.getByLabel('Add a personal task').fill('Review microphones')
    await page.getByRole('button',{name:'Add task'}).click()
    await page.getByText(/No current view/).waitFor()
    assert.deepEqual(book.workspace().goals[1].extra,[])
    await open()
    await page.getByText(goal).waitFor()
    assert.equal(await criterion.inputValue(),'Keyboard and microphones')
    await page.close()
    assert(!session.active())
  }finally{await session.close()}
})

test('Live workspace · wrong code, changed selection and explicit end all retire pending access',async()=>{
  for(const mode of ['wrong','changed','revoke']){
    const {session,book,page,code}=await owner()
    try{
      assert(session.active())
      const typed=await code()
      if(mode==='changed'){
        const s=book.workspace()
        s.selected=s.goals[0].id
        book.saveWorkspace(s)
      }
      if(mode==='revoke'){
        await session.approve(typed)
        await session.close()
      }else await assert.rejects(session.approve(mode==='wrong'?'000000':typed))
      assert(!session.active())
      assert(page.isClosed())
      await assert.rejects(session.approve(typed))
    }finally{await session.close()}
  }
})

test('Live workspace · expired grant retires the page even before the next request',async t=>{
  const {session,page,code}=await owner()
  try{
    await session.approve(await code())
    const after=Date.now()+300_001
    t.mock.method(Date,'now',()=>after)
    assert(!session.active())
  }finally{await session.close()}
  assert(page.isClosed())
})

test('Live workspace · no pairing on closed or held objectives',async()=>{
  const now=Date.now()
  const s=await change(fresh(now),{kind:'new',goal:'Stop this project. No outreach.',criterion:''},now,new AbortController().signal)
  const book={workspace:()=>s,saveWorkspace:()=>assert.fail('Must stay unchanged')}
  await assert.rejects(beginCompanion(book,s.selected!,true))
  s.goals[0].goal=goal
  s.goals[0].closed={success:false,outcome:'Withdrawn'}
  await assert.rejects(beginCompanion(book,s.selected!,true))
})
