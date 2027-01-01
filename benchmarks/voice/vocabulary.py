"""Research only. Owner-approved spans, scoped to one project and language."""
from dataclasses import dataclass
import re

@dataclass(frozen=True)
class Edit:
    project: str
    lang: str
    heard: str
    written: str
    source: str

def correction(project, lang, transcript, corrected, term, source):
    """Align a single corrected span. Reject simultaneous edits and ambiguous boundaries."""
    pattern = r"[^\W\d_]+"
    def words(text):
        return re.findall(pattern,text)
    before, after = words(transcript), words(corrected)
    if after.count(term)!=1: return None
    pos = after.index(term)
    n = len(before)-len(after)+1
    if not 1<=n<=3: return None
    if [x.casefold() for x in before[:pos]+before[pos+n:]] != [
            x.casefold() for x in after[:pos]+after[pos+1:]]: return None
    heard = ' '.join(before[pos:pos+n])
    if heard == term or len(heard)<3 or len(heard)>50: return None
    return Edit(project,lang,heard,term,source)

def suggest(text, project, lang, approved):
    # Literal case-sensitive word matches, one pass. No cascades or fuzzy substitution.
    answers = {}
    for entry in approved:
        if entry.project==project and entry.lang==lang:
            answers.setdefault(entry.heard,set()).add(entry.written)
    if not answers: return text
    pattern = r'(?<!\w)(?:'+'|'.join(map(re.escape,sorted(answers,key=len,reverse=True)))+r')(?!\w)'
    def replace(m):
        values = answers[m[0]]
        return next(iter(values)) if len(values)==1 else m[0]
    return re.sub(pattern,replace,text)

# Separate transfer probe. This fictional project has owner-approved topic cues.
# The same cues apply to every alias. No recognition results inform this list.
topics = {
    'en': {'repository','developers','agent','benchmark','release','model','software'},
    'es': {'repositorio','desarrolladores','agente','prueba','versión','modelo','software'}
}

def contextual(text, project, lang, approved):
    if not topics.get(lang,set()).intersection(re.findall(r'\w+', text.casefold())):
        return text
    return suggest(text,project,lang,approved)
