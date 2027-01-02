import {cpSync,copyFileSync,lstatSync,mkdirSync,readFileSync} from 'node:fs'
import {dirname,join} from 'node:path'
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'

export function modules(root,daily=false){
  const copy=file=>{
    const dest=join(root,file)
    mkdirSync(dirname(dest),{recursive:true})
    assert(lstatSync(file).isFile())
    copyFileSync(file,dest)
  }
  // Only runtime modules and named public fixtures. Never recursively copy a checkout or owner directory.
  for(const file of ['LICENSE','package.json','tests/resonance-fixture.mjs',
    ...['first-owner','seven-owner','owner-connections','contribution','local-channel'].map(n=>'scripts/'+n+'.ts'),
    ...['toolsmith-v1','toolsmith-v2','toolsmith-transfer-v2','dialogue-procedure-v2','alpha-8-probes',
      'alpha-8-rubric','alpha-8-comparison'].map(n=>'benchmarks/'+n+'.json')]) copy(file)
  const tracked = execFileSync('git',['ls-files','-z','src'],{encoding:'utf8'}).split('\0')
  for (const file of tracked) if (/\.(ts|mjs)$/.test(file)) copy(file)
  cpSync('web/dist',join(root,'web/dist'),{recursive:true})
  if(!daily)for(const file of ['package.json','lib/typescript.js','LICENSE.txt','ThirdPartyNoticeText.txt'])
    copy('node_modules/typescript/'+file)
  const lock=JSON.parse(readFileSync('package-lock.json','utf8'))
  for (const [dir,pkg] of Object.entries(lock.packages)) {
    // The Python adapter always loads WASM. Never ship native Monty or WASI filesystem bindings.
    if (!dir || pkg.dev || dir.startsWith('node_modules/@pydantic/monty-') ||
        dir.startsWith('node_modules/@bytecodealliance/jco-node-fs')) continue
    assert(dir.startsWith('node_modules/')&&!dir.includes('..'))
    assert.equal(JSON.parse(readFileSync(join(dir,'package.json'),'utf8')).version,pkg.version)
    cpSync(dir,join(root,dir),{recursive:true,filter:path=>!lstatSync(path).isSymbolicLink()})
  }
}
