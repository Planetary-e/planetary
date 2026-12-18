export type Wire={refresh:()=>Promise<void>,send:(side:'a'|'b',packet:object,expires:number)=>Promise<unknown>}
export function relays(root:string):Promise<(index:number,run:(wire:Wire)=>Promise<void>)=>Promise<void>>
