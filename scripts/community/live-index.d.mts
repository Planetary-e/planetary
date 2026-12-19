export type Hit={id:number,score:number}
export function discovery():Promise<{revision:string,close:()=>Promise<void>,search:(offers:{id:number,text:string}[],needs:string[])=>Promise<Hit[][]>}>
