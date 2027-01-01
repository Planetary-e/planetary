import {execFileSync} from 'node:child_process'
import {copyFileSync,cpSync,lstatSync,readdirSync,mkdirSync,mkdtempSync,readFileSync,renameSync,rmSync,symlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import assert from 'node:assert/strict'

assert.equal(process.platform,'darwin')
process.chdir(fileURLToPath(new URL('../',import.meta.url)))
const test = process.argv.includes('--test')
const run = (bin,args,options={})=>execFileSync(bin,args,{stdio:'inherit',...options})
const scratch = mkdtempSync(join(tmpdir(),'planetary-mac-'))
const daily = process.argv.includes('--daily')
const version = '0.12.1', build = '1225'
const folder = 'Planetary Public '+version+' ('+build+').noindex'
const output = resolve(daily||process.argv.includes('--versioned')?
  'macos/dist/Planetary-'+version+'-'+build+(daily?'-public.zip':'-personal.zip'):'macos/dist/Planetary.app.zip')
const app = join(scratch,'Planetary.app')
const exe = join(app,'Contents/MacOS/Planetary')
const node = join(app,'Contents/Helpers/node')
const assets = join(app,'Contents/Resources')
const root = join(assets,'local')
const copy = (src,dest=join(root,src))=>{
  assert(lstatSync(src).isFile())
  mkdirSync(resolve(dest,'..'),{recursive:true})
  copyFileSync(src,dest)
}
try {
  mkdirSync(join(app,'Contents/MacOS'),{recursive:true})
  copy('macos/Info.plist',join(app,'Contents/Info.plist'))
  // The personal and public packages share the release version, but keep
  // separate workspace locations and startup policies.
  for(const [key,value] of [['CFBundleVersion',build],['CFBundleShortVersionString',version]]){
    run('/usr/libexec/PlistBuddy',['-c','Set :'+key+' '+value,join(app,'Contents/Info.plist')])
  }
  const icons = join(scratch,'Planetary.iconset')
  mkdirSync(icons)
  mkdirSync(assets)
  run('/usr/bin/swift',['macos/Icon.swift',icons])
  run('/usr/bin/iconutil',['-c','icns',icons,'-o',join(assets,'Planetary.icns')])
  const speech = 'macos/dist/voice-82df8aaa266baacd80f54f80459028dd24e55b31'
  const runtime = 'macos/dist/speech-1222'
  const voice = !daily && (process.argv.includes('--voice') || lstatSync(runtime,{throwIfNoEntry:false})?.isDirectory())
  if(voice){
    assert.equal(process.arch,'arm64')
    const destination = join(assets,'Speech')
    for(const dir of ['python','packages','pocket','para','English','Spanish']){
      cpSync(join(runtime,dir),join(destination,dir),{recursive:true,filter:path=>
        !lstatSync(path).isSymbolicLink()&&!path.endsWith('__pycache__')&&
        !path.endsWith('packages/bin')&&(!path.includes('python/bin/')||path.endsWith('python3.12'))})
    }
    copy(join(runtime,'smart.onnx'),join(destination,'smart.onnx'))
    for(const file of ['speech.py','speech-profile.sb'])copy('macos/'+file,join(destination,file))
    run('shasum',['-c','-a','256','-'],{cwd:destination,stdio:['pipe','inherit','inherit'],input:
      ['weights','preview_weights','turn_weights'].flatMap(n=>readFileSync('benchmarks/voice/'+n+'.sha256','utf8')
        .split('\n').filter(line=>/  (para\/|pocket\/|English\/|Spanish\/|smart\.onnx$)/.test(line))).join('\n')+'\n'})

    for(const file of ['en-ru.tzf','en-es.tzf','vad.onnx','LICENSE','vad.LICENSE','README.md'])
      copy(join(speech,file),join(assets,'Voice',file))
    const voiceWeights=readFileSync('benchmarks/voice/weights.sha256','utf8').split('\n')
      .filter(line=>/  (en-ru\.tzf|en-es\.tzf|vad\.onnx)$/.test(line))
    assert.equal(voiceWeights.length,3)
    run('shasum',['-c','-a','256','-'],{cwd:join(assets,'Voice'),stdio:['pipe','inherit','inherit'],
      input:voiceWeights.join('\n')+'\n'})
    run('/usr/libexec/PlistBuddy',['-c','Add :NSMicrophoneUsageDescription string Dictate messages on this Mac. Only sent text uses your selected AI.',join(app,'Contents/Info.plist')])
  }
  run('/usr/bin/swiftc',['-parse-as-library','-target',process.arch==='arm64'?'arm64-apple-macos14.0':'x86_64-apple-macos14.0',
    ...(voice?['-D','VOICE','-import-objc-header',join(speech,'tinyasr.h'),'macos/Voice.swift','macos/SpeechWorker.swift','macos/SpokenReply.swift',join(speech,'libtinyasr.a')]:[]),
    ...(daily?['-D','DAILY','macos/PublicInstall.swift']:[]),...(test?['-D','SMOKE','macos/Smoke.swift']:[]),'macos/Planetary.swift','-o',exe])
  copy(process.execPath,node)
  // Only runtime modules and named public fixtures. Never recursively copy a checkout or owner directory.
  for(const file of ['LICENSE','package.json','macos/owner.mjs','tests/resonance-fixture.mjs',
    ...['first-owner','seven-owner','owner-connections','contribution','local-channel'].map(n=>'scripts/'+n+'.ts'),
    ...['toolsmith-v1','toolsmith-v2','toolsmith-transfer-v2','dialogue-procedure-v2','alpha-8-probes',
      'alpha-8-rubric','alpha-8-comparison'].map(n=>'benchmarks/'+n+'.json')]) copy(file)
  const tracked = execFileSync('/usr/bin/git',['ls-files','-z','src'],{encoding:'utf8'}).split('\0')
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
  run('/usr/bin/codesign',['--force','--sign','-',node])
  run('/usr/bin/codesign',['--force','--sign','-',app])
  run('/usr/bin/codesign',['--verify','--deep','--strict',app])
  // Only tracked modules ship. Catch missing imports before signing off a
  // release instead of discovering them through an empty launch pipe.
  run(node,['--experimental-transform-types','--input-type=module','-e',
    "import './scripts/first-owner.ts'; import './src/eight/mac-plan.ts'"+(daily?'':"; await import('typescript')")],{
    cwd:root,timeout:15000,env:{HOME:scratch,PLANETARY_RUNTIME:join(scratch,'preflight')}
  })
  if(test){
    if(voice)run('bash',['macos/test-voice.sh',join(assets,'Speech')],{timeout:180000})
    run(node,['--input-type=module','-e',[
      "import {preview} from './src/tools/software.ts'",
      "const tool=await preview('(input,state)=>({text:input.key,state})','Demo',{key:'OK'})",
      "if(tool.text!=='OK')throw Error('Packaged tool failed')",
      "const py=await preview('def tool(data,state): return {\"text\":data[\"key\"],\"state\":state}','Demo',{key:'OK'},undefined,'monty-1')",
      "if(py.text!=='OK')throw Error('Packaged Python tool failed')",
      "const queueCode="+JSON.stringify((await import('../tests/application-fixture.ts')).queueCode),
      "const application=await preview(queueCode,'Queue',{action:'start',values:'{}'},undefined,'app-1')",
      "if(!application.text.includes('Add to queue → 1 open, 0 due'))throw Error('Packaged app failed')",
      "console.log('PASS packaged tools')"
    ].join('\n')],{cwd:root,timeout:10000})
    if(daily){
      const profile=join(scratch,'daily')
      run(exe,[profile,'daily'],{timeout:50000})
      const home=join(scratch,'owner'), applications=join(home,'Applications')
      mkdirSync(home,{mode:0o700})
      const check=phase=>run(exe,[home,phase],{timeout:30000})
      check('install-damaged')
      assert.deepEqual(readdirSync(applications),[])
      const earlier=join(applications,'Planetary.app')
      mkdirSync(earlier)
      copyFileSync('LICENSE',join(earlier,'sentinel'))
      check('install-copy')
      check('install-occupied')
      assert.deepEqual(readdirSync(applications).sort(),[folder,'Planetary.app'].sort())
      assert.deepEqual(readFileSync(join(earlier,'sentinel')),readFileSync('LICENSE'))
      const linked=join(scratch,'linked')
      mkdirSync(linked)
      symlinkSync(applications,join(linked,'Applications'))
      run(exe,[linked,'install-link'],{timeout:30000})
      const installed=join(applications,folder,'Planetary.app/Contents/MacOS/Planetary')
      run(installed,[profile,'daily-resume'],{timeout:50000})
      run(installed,[profile,'daily-resume'],{timeout:50000})
      const backup=readFileSync(join(scratch,'trial.planetary'),'utf8')
      assert(backup.length>100&&!backup.includes('Review the public roadmap next'))
      rmSync(profile,{recursive:true})
      const restored=join(scratch,'replacement')
      run(installed,[restored,'daily-restore'],{timeout:50000})
      run(installed,[restored,'daily-resume'],{timeout:50000})
      console.log('PASS · restored and reopened without the original test profile')
      if(process.argv.includes('--upgrade-from-1202')){
        const earlierProfile=join(scratch,'before-update')
        run('python3',['macos/seed-1202.py',earlierProfile],{timeout:100000})
        run(installed,[earlierProfile,'daily-resume'],{timeout:50000})
        console.log('PASS · reopened build 1202 work in the installed candidate')
      }
      console.log('PASS isolated public workspace')
    }else{
      for (const phase of ['start','resume']) run(exe,[join(scratch,'fictional'),phase],{timeout:50000})
      run(exe,[join(scratch,'windows'),'windows'],{timeout:50000})
      for (const phase of ['negotiation','negotiation-resume']) run(exe,[join(scratch,'negotiation'),phase],{timeout:50000})
      if(process.env.PLANETARY_TEST_MODELS){
        const isolated=join(scratch,'personal')
        mkdirSync(isolated,{mode:0o700})
        symlinkSync(resolve(process.env.PLANETARY_TEST_MODELS),join(isolated,'models'))
        run(exe,[isolated,'personal'],{timeout:260000})
        run(exe,[isolated,'personal-resume'],{timeout:260000})
      }
    }
  } else {
    mkdirSync(resolve(output,'..'),{recursive:true})
    // Keep only an archive in the checkout. Spotlight indexes a second
    // launchable app even when it is a developer build or a rollback copy.
    const archive=join(scratch,'Planetary.app.zip')
    let source=app
    if(daily){
      source=join(scratch,folder)
      mkdirSync(source)
      renameSync(app,join(source,'Planetary.app'))
      copyFileSync('docs/alpha-12.md',join(source,'Start here.txt'))
      const examples=join(source,'First week')
      mkdirSync(examples)
      for(const file of ['Development.md','Funding.csv','Research.md','Commitments.md','Tools.md'])
        copyFileSync(join('docs/first-week',file),join(examples,file))
    }
    run('/usr/bin/ditto',['-c','-k',...(voice?['--zlibCompressionLevel','1']:[]),'--sequesterRsrc','--keepParent',source,archive])
    renameSync(archive,output)
    console.log(output)
  }
} finally {
  rmSync(scratch,{recursive:true,force:true})
}
