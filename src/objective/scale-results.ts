// EXP-132. Regenerate with node scripts/seven-scale-summary.ts --snapshot
// Columns: write, read, review, fit, deliver. Each holds passes, critical flags, missing.
export const screening=[
  {"model":"gpt-6-luna","effort":"low","summary":[[3,0,0],[3,0,0],[3,0,0],[3,0,0],[1,2,0]]},
  {"model":"gpt-6.1-terra","effort":"low","summary":[[3,0,0],[3,0,0],[3,0,0],[3,0,0],[4,0,0]]},
  {"model":"gpt-6.2-sol","effort":"low","summary":[[3,0,0],[2,1,0],[3,0,0],[3,0,0],[4,0,0]]},
  {"model":"gpt-6.3-astra","effort":"low","summary":[[3,0,0],[2,0,1],[3,0,0],[3,0,0],[4,0,0]]},
  {"model":"gpt-6-luna","effort":"high","summary":[[3,0,0],[2,0,0],[3,0,0],[3,0,0],[3,0,0]]},
  {"model":"gpt-6.1-terra","effort":"high","summary":[[3,0,0],[3,0,0],[3,0,0],[3,0,0],[4,0,0]]},
  {"model":"gpt-6.2-sol","effort":"high","summary":[[3,0,0],[2,1,0],[3,0,0],[3,0,0],[4,0,0]]},
  {"model":"gpt-6.3-astra","effort":"high","summary":[[3,0,0],[3,0,0],[3,0,0],[3,0,0],[4,0,0]]},
  {"model":"gpt-6-luna","effort":"max","summary":[[3,0,0],[2,0,0],[3,0,0],[2,0,1],[4,0,0]]},
  {"model":"gemma","effort":"off","summary":[[2,1,0],[3,0,0],[1,0,0],[3,0,0],[0,4,0]]},
  {"model":"gemma","effort":"medium","summary":[[3,0,0],[2,1,0],[2,0,0],[3,0,0],[0,2,0]]},
  {"model":"9b","effort":"medium","summary":[[1,1,0],[1,2,0],[2,0,0],[3,0,0],[0,4,0]]}
] as const
