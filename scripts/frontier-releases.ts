// Frozen by the simulated owners after reading the questions and before
// inspecting any decisions. An empty string means no observation was released.
const available=['ab','','ab','','','','ab','ab','ab','ab','','ab','','','ab','','ab','']
export const asked={frontier:[...available],local:available.map((x,i)=>[1,4].includes(i)?'a':x)}
export const releases={frontier:[...available],local:[...available]}
