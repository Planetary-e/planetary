import type {Role} from '../agent-messages.ts'

export const macRoles=['talker','judge','doer','reviewer'] as const
export const roleTasks={doer:'planning',reviewer:'verification'} as const
export const localNames={gemma:'Gemma 4 E4B',qwen:'Qwen 3.5 4B'}
export type LocalModel=keyof typeof localNames
export type Assignments=Record<Role,string>
export const localModel=(id:string):id is LocalModel=>Object.hasOwn(localNames,id)
export const allLocal=(model:LocalModel):Assignments=>({talker:model,judge:model,doer:model,reviewer:model})
export const hybrid=(roles:Assignments)=>!localModel(roles.doer)||!localModel(roles.reviewer)
