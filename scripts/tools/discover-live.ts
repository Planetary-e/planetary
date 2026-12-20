import { discoverTools } from '../evolver/frontier.ts'
import { fingerprint,validateProposals } from './discovery.ts'

const {content,...metrics}=await discoverTools()
const second=process.argv[2]==='--send-synthetic-transfer'
const final=process.argv[2]==='--send-synthetic-confirmation'
validateProposals(content.proposals,second,final)
console.log(JSON.stringify({history:fingerprint(second,final),...metrics,proposals:content.proposals},null,2))
