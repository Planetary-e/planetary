export type ConnectionState={
  peer:boolean, workshop:boolean, disableCompanion?:boolean, codes?:{phone:string,mac:string}, simulatorUntil?:number, agentReady?:true,
  mode:'off'|'pairing'|'companion'|'contributor'|'workshop',
  until?:number,grant?:string
}
export type ConnectionAction=
  | {kind:'connect',project:string,via:'companion'|'contributor'|'simulator',approved:true}
  | {kind:'connect',project:string,via:'macAgent',approved:true,chatGPT:true}
  | {kind:'connect',project:string,via:'workshop',goal:string,approved:true}
  | {kind:'pair',project:string,code:string,approved:true}
  | {kind:'disconnect',project:string,grant:string}
