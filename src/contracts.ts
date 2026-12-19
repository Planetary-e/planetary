import type { Work, WorkCommand } from './collaboration.ts'
import type { Channel, MailLink, Message } from './mail.ts'

export type Role = 'a' | 'b' | 'c'
export type Offer = { source?: 'resonance-fixture', id: string, summary: string, expires: number }
// One connection is scoped to a mutually authenticated peer workspace,
// one offer and its original deadline. Never send the local project ID.
export type ConnectionRef = { id: string, offer: string, expires: number }
export type Connection = ConnectionRef & { status: 'pending' | 'connected' | 'declined' | 'withdrawn' | 'expired' }
export type Ask = { id: string, offer: string, size: number, district: District, expires: number }
export type District = 'Riverside' | 'Old Town' | 'North End'
export type Finding = {
  venue: string, capacity: number, access: 'verified' | 'unknown' | 'stairs',
  source: string, recommendation: 'visit' | 'check access' | 'unsuitable'
}
export type Result =
  | { status: 'pending' | 'declined' | 'withdrawn' | 'expired' }
  | { status: 'shared', finding: Finding }
export type Revision = { version: number, source: string, at: number, checkAccess: boolean }
export type Project = {
  id: string, goal: string, question: string, size?: number, district?: District,
  connection?: ConnectionRef & { status: Connection['status'] | 'inviting' }, taskId?: string,
  mailLink?: MailLink, invitingMail?: boolean, mailUncertain?: 'send' | 'confirm', receiptMissing?: boolean,
  offer?: Offer, searched?: boolean, ask?: Ask, result?: Result, canceled?: boolean, closePending?: boolean, trustLost?: boolean, contacting?: boolean,
  invitation?: Message, sent?: boolean, replies?: Message[], confirmed?: boolean,
  confirmation?: Message, reviewedReply?: string, ended?: boolean
}
export type Organizer = { work?: Work, role: 'a', project?: Project }
export type Advisor = {
  work?: Work
  role: 'b', connection?: Connection, canceledInvites?: string[], offer?: Offer, request?: Ask, result?: Result, draft?: Finding,
  versions: Revision[], active: number, privateNote: string
}
export type Inbox = { general?: boolean, role: 'c', messages: Message[], connections: MailLink[] }
export type View = Organizer | Advisor | Inbox
export type ChannelView = {
  receiveUntil?: number
  matchUntil?: number
  attention?: import('./availability.ts').Attention
  offerPaused?: boolean
  reserve?: boolean
  team?: string
  weak?: boolean
  fit?: number
  capabilitySearch?: boolean
  general?: boolean
  deferred?: boolean
  paused?: boolean
  queued?: boolean
  awaitingOffer?: boolean
  resumeAt?: number
  synthesisAt?: number
  priorityAt?: number
  stage: 'idle' | 'listing' | 'matched' | 'requested' | 'review' | 'active' | 'stopped'
  verified: boolean
  unavailable: boolean
  closing: boolean
  pending: boolean
  expires?: number
}
export type Command = WorkCommand | import('./shared-goal.ts').TrialCommand
  | { action:'setAttention',limit:number }
  | { action:'pauseOffer' }
  | { action:'resumeOffer',approved:true }
  | import('./backup.ts').PrepareBackup
  | { action: 'withdrawSearch' }
  | { action: 'pauseSync' | 'resumeSync' }
  | { action: 'requestWeakChannel' | 'requestChannel' | 'acceptChannel' | 'declineChannel' | 'verifyChannel' | 'stopChannel' | 'retryChannel' | 'checkTask' | 'checkDelivery' }
  | { action: 'start', goal: string }
  | { action: 'clarify', district: District, size: number }
  | { action: 'search' | 'connect' | 'connectMail' | 'checkMail' | 'contact' | 'refresh' | 'cancel' | 'clear' | 'retryClose' }
  | { action: 'acceptConnection' | 'declineConnection' | 'disconnect', id: string }
  | { action: 'acceptMail' | 'declineMail' | 'disconnectMail', thread: string, channel: Channel }
  | { action: 'publish', scope: 'full' | 'capacity' }
  | { action: 'withdraw' | 'decline' | 'evaluate' | 'share' | 'revoke' }
  | { action: 'learn' | 'rollback' }
  | { action: 'draft', channel: Channel, time: string }
  | { action: 'prepareConfirmation', time: string, agreed: true }
  | { action: 'send' | 'confirm' | 'end' }
  | { action: 'reply', thread: string, channel: Channel, body: string }
