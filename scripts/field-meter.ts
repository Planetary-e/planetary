// Gross system energy during inference. Read only the power measurement,
// never persist device identifiers or other battery properties.
import { execFileSync } from 'node:child_process'
import { statfsSync } from 'node:fs'

export function pressureLevel(){
  const disk=statfsSync('/private/tmp')
  if(disk.bavail*disk.bsize<8*1024**3)return 'disk'
  return execFileSync('/usr/sbin/sysctl',['-n','kern.memorystatus_vm_pressure_level'],{encoding:'utf8'}).trim()
}
export function pressure(){
  return pressureLevel()!=='1'
}
export function meter(processGroup?:number){
  let peakKiB=0,total=0,count=0
  const started=performance.now()
  function sample(){
    const report=execFileSync('/usr/sbin/ioreg',['-r','-c','AppleSmartBattery','-d','1'],{encoding:'utf8'})
    const mw=Number(/"SystemLoad"\s*=\s*(\d+)/.exec(report)?.[1])
    if(mw>0 && mw<250000){total+=mw;count++}
    const ps=execFileSync('/bin/ps',['-axo','ppid=,rss=,pgid=,comm='],{encoding:'utf8'})
    let resident=0
    for(const line of ps.split('\n')){
      const [parent,rss,group,...command]=line.trim().split(/\s+/)
      const worker=processGroup===undefined?Number(parent)===process.pid && command.join(' ').endsWith('llama-server'):
        Number(group)===processGroup
      if(worker)resident+=Number(rss)
    }
    peakKiB=Math.max(peakKiB,resident)
  }
  const timer=setInterval(sample,1000)
  return ()=>{
    clearInterval(timer)
    const ms=Math.round(performance.now()-started)
    return {ms,peakKiB,samples:count,grossWh:count?Number((total/count*ms/3.6e9).toFixed(4)):null}
  }
}
