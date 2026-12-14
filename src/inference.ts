import OpenAI from 'openai'
import { localPlanner } from './agent.ts'
import { authorize, requireThat, type Grant, type Scope } from './policy.ts'

// This evaluation lane has no access to node stores, external replies or tools.
// The UI uses only the local planner. A caller must separately supply a scoped
// grant and credentials to run a synthetic evaluation on another provider.
const prompts = {
  workshop: 'What venue details should I clarify for a community workshop?',
  garden: 'Which site visit details matter when starting a community garden?'
}

type Route =
  | { kind: 'local' }
  | { kind: 'openai', model: string, key: string }
  | { kind: 'ollama', model: string, port: number }

export function inferenceScope(route: Route, fixture: keyof typeof prompts): Scope {
  requireThat(Object.hasOwn(prompts, fixture))
  const model = route.kind === 'local' ? localPlanner.version : route.model
  const recipient = route.kind === 'ollama' ? '127.0.0.1:' + route.port : route.kind
  return { owner: 'evaluator', operation: 'clarification/v1', task: fixture,
    recipient, purpose: 'synthetic comparison', channel: route.kind,
    payload: JSON.stringify({ model, input: prompts[fixture], max_output_tokens: 200 }) }
}

export async function infer(route: Route, fixture: keyof typeof prompts, grant?: Grant, http = fetch) {
  const scope = inferenceScope(route, fixture)
  authorize(grant, scope, Date.now())
  const input = prompts[fixture]
  if (route.kind === 'local') return { version: localPlanner.version, text: localPlanner.clarify(input) }
  requireThat(route.model.trim())
  if (route.kind === 'ollama') {
    requireThat(Number.isInteger(route.port) && route.port > 1023 && route.port < 65536)
    const result = await http(`http://127.0.0.1:${route.port}/api/generate`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(15000),
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ model: route.model, prompt: input, options: { num_predict: 200 }, stream: false })
    })
    requireThat(result.ok, 'Local inference failed. No fallback is authorized.')
    const data = await result.json()
    requireThat(typeof data.response === 'string')
    return { version: route.model, text: data.response as string }
  }
  requireThat(route.kind === 'openai' && route.key?.trim())
  const client = new OpenAI({ apiKey: route.key, baseURL: 'https://api.openai.com/v1',
    maxRetries: 0, timeout: 15000, fetch: http, fetchOptions: { redirect: 'error' } })
  const result = await client.responses.create({ model: route.model, input, store: false, max_output_tokens: 200 })
  requireThat(result.status === 'completed' && result.output_text, 'No complete response.')
  return { version: result.model, text: result.output_text, tokens: result.usage?.total_tokens }
}
