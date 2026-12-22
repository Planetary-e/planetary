import type {Role} from '../agent-messages.ts'
import type {Responsibility} from './qualification.ts'

export const macRoles=['talker','judge','doer','reviewer'] as const
export const roleTasks={
  talker:'understanding',judge:'classification',doer:'planning',reviewer:'verification'
} as const satisfies Record<Role,Responsibility>
export type RoleTask=typeof roleTasks[Role]
export const roleNames={talker:'Talker',judge:'Judge',doer:'Doer',reviewer:'Reviewer'} as const
export const localNames={gemma:'Gemma 4 E4B',qwen:'Qwen 3.5 4B'}
export type LocalModel=keyof typeof localNames
export type Assignments=Record<Role,string>
export const localModel=(id:string):id is LocalModel=>typeof id==='string'&&Object.hasOwn(localNames,id)
export const allLocal=(model:LocalModel):Assignments=>({talker:model,judge:model,doer:model,reviewer:model})
export const hybrid=(roles:Assignments)=>macRoles.some(key=>!localModel(roles[key]))
