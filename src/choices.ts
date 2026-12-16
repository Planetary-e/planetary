// Treat only explicit label sets as votes. Never infer one from prose.
export function labels(value: string) {
  if (value === 'X') return []
  if (!/^[ABC](?:, ?[ABC]){0,2}$/.test(value)) return
  const values = value.split(/, ?/)
  if (new Set(values).size === values.length) return values
}

export function overlap(left: string, right: string) {
  const a = labels(left), b = labels(right)
  if (a && b) return a.filter(label => b.includes(label))
}
