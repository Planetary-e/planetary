// Only complete questions enter the private route. Drafting a message
// about a follow-up is still an ordinary agent request.
export function followQuestion(message:string){
  const ask=message.trim().toLowerCase().replace(/^please\s+/,'').replace(/who[’']s/g,'who is')
    .replace(/[?,.!]/g,'').replace(/\s+/g,' ').trim()
  const me='who is waiting (?:on|for) me',them='who am i waiting (?:on|for)'
  return new RegExp('^(?:'+me+'(?: and '+them+')?|'+them+'(?: and '+me+')?|(?:show )?(?:my )?follow[- ]ups)$').test(ask)
}
