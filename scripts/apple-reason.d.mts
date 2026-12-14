import type { ChildProcess } from 'node:child_process'
export function connectWorker(child: ChildProcess, signal: AbortSignal): Promise<{
  readonly closed: boolean
  choose(input: unknown, signal: AbortSignal): Promise<string>
  close(): Promise<unknown>
}>
export function restartableWorker(signal: AbortSignal,
  start: (signal: AbortSignal) => ReturnType<typeof connectWorker>): Promise<{
  choose(input: unknown, signal: AbortSignal): Promise<string>
  close(): Promise<unknown>
}>
