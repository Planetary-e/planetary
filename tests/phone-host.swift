import AppKit
import WebKit

// Only linked into the disposable --projects build. Exercise the same
// sidebar, scoped approval and revocation as the interactive Trial.
extension Planetary {
    func exercisePhone(ending: Bool) {
        #if AGENT_TEST
        let agent = true
        #else
        let agent = false
        #endif
        if ending { showNode() }
        web.callAsyncJavaScript("""
        async function waitFor(find) {
          for (let i=0;i<120;i++) {
            const result=find()
            if (result && !result.matches(':disabled')) return result
            await new Promise(resolve=>setTimeout(resolve,100))
          }
          throw Error('Missing trial control')
        }
        const button = name => [...document.querySelectorAll('.phone-trial button')].find(b=>b.textContent===name)
        if (!ending) {
          const project = await waitFor(()=>document.querySelector('button.project[title="Improve the public Planetary workspace"]'))
          project.click()
          await waitFor(()=>document.querySelector('h2[title="Improve the public Planetary workspace"]'))
          const allow = await waitFor(()=>button(agent ? 'Allow Mac agent with ChatGPT' : 'Allow iPhone control'))
          allow.click()
          await waitFor(()=>button('End control'))
        } else {
          if (!agent) await waitFor(()=>[...document.querySelectorAll('.phone-trial [role=status]')].find(s=>s.textContent==='1 of 1 step complete'))
          const end = await waitFor(()=>button('End control'))
          end.click()
          await waitFor(()=>button('Allow iPhone control'))
        }
        return true
        """, arguments: ["ending":ending,"agent":agent], in: nil, in: .page) { result in
            guard case .success = result else {
                self.web.evaluateJavaScript("""
                JSON.stringify({hidden:document.hidden,steps:document.querySelector('.phone-trial [role=status]')?.textContent,
                  control:document.querySelector('.phone-trial button')?.textContent})
                """) { state, _ in
                    FileHandle.standardError.write(Data("Trial control unavailable \(state as? String ?? "unknown")\n".utf8))
                    exit(2)
                }
                return
            }
            FileHandle.standardOutput.write(Data((ending ? "ended\n" : "allowed\n").utf8))
        }
    }
}
