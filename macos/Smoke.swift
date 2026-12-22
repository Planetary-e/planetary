#if SMOKE
import AppKit
import WebKit

extension Planetary {
    func smoke() {
        let start = CommandLine.arguments[2] == "start"
        // This target never opens the default browser. Test the actual handoff up to that boundary.
        for invalid in ["https://auth.openai.com.invalid/api/accounts/authorize",
                        "https://auth.openai.com/api/accounts/authorize?redirect_uri=https://example.invalid",
                        "file:///tmp/owner","https://chatgpt.com/settings/usage?untrusted"] {
            browser(URL(string: invalid)!, login: !invalid.contains("chatgpt.com"))
        }
        let exercise = """
        const wait = async fn => {
          for (let i=0;i<100;i++) {
            const found = fn()
            if (found) return found
            await new Promise(resolve=>setTimeout(resolve,70))
          }
          throw Error('UI timeout')
        }
        const click = async name => (await wait(()=>[...document.querySelectorAll('button:enabled')].find(x=>x.textContent.trim()===name))).click()
        const goal='Organize a marine acoustics pilot with a technician and a commercial partner'
        const fill = (field,value) => {
          Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),'value').set.call(field,value)
          field.dispatchEvent(new Event('input',{bubbles:true}))
        }
        if(start){
          await click('I use ChatGPT')
          await click('Sign in with ChatGPT')
          await click('Cancel sign-in')
          await wait(()=>document.body.innerText.includes('No account connected.'))
          await click('Continue without AI')
          const field=await wait(()=>document.getElementById('ob-goal'))
          fill(field,goal)
          fill(document.getElementById('ob-criterion'),'Identify a feasible joint rehearsal for the tidal archive demonstration')
          await click('Start objective')
        }
        await wait(()=>[...document.querySelectorAll('h1,h2')].some(x=>x.textContent.includes(goal)))
        if(start){
          const invite=await wait(()=>[...document.querySelectorAll('summary')].find(x=>x.textContent.includes('Ask a guest by test email')))
          invite.click()
          fill(invite.parentElement.querySelector('input'),'Can you discuss a public pilot this week?')
          await click('Send this test email')
          await wait(()=>document.body.textContent.includes('20 minutes on Friday'))
        } else if(document.body.textContent.includes('20 minutes on Friday')) return false
        const {eight}=await (await fetch('/api/objectives',{headers:{authorization:'Bearer '+sessionStorage.getItem('planetary.first-owner')}})).json()
        return !location.hash && eight.config.ready && eight.config.prefs.share==='nothing' &&
          eight.auth.state==='disconnected' && !eight.config.log.length && !eight.config.prefs.euros
        """
        web.callAsyncJavaScript(exercise, arguments: ["start": start], in: nil, in: .page) { result in
            guard case .success(let ok) = result, ok as? Bool == true, self.handoffs == (start ? 1 : 0) else {
                print("Mac WebKit check failed. Browser handoffs",self.handoffs)
                exit(1)
            }
            print(start ? "PASS · isolated browser handoff, cancellation, offline objective, local test email" : "PASS · reopened saved objective with no sharing or model calls")
            NSApp.terminate(nil)
        }
    }
}
#endif
