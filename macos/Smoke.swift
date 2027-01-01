#if SMOKE
import AppKit
import WebKit

extension Planetary {
    #if DAILY
    // Test builds only. The temporary root is created and removed by build.mjs.
    var backupFixture: URL {
        let parent = URL(fileURLWithPath: CommandLine.arguments[1]).resolvingSymlinksInPath().deletingLastPathComponent()
        precondition(parent.lastPathComponent.hasPrefix("planetary-mac-"))
        return parent.appendingPathComponent("trial.planetary")
    }

    func downloadDidFinish(_ download: WKDownload) {
        web.evaluateJavaScript("window.fixtureSaved = true")
    }

    static func smokeInstall() {
        let home = URL(fileURLWithPath: CommandLine.arguments[1]).resolvingSymlinksInPath()
        let phase = CommandLine.arguments[2]
        do {
            let copy = try PublicInstall.install(in: home)
            precondition(phase == "install-copy" && FileManager.default.fileExists(atPath: copy.path))
        } catch PublicInstall.Failure.signature where phase == "install-damaged" {
        } catch PublicInstall.Failure.occupied where phase == "install-occupied" {
        } catch PublicInstall.Failure.location where phase == "install-link" {
        } catch { fatalError("Unexpected install result for \(phase): \(error)") }
        print("PASS ·", phase)
    }
    #endif
    func checkBackground(resume: Bool) async throws {
        guard let entry, let key = entry.fragment else { fatalError("Missing test node") }
        var request = URLRequest(url: URL(string: "/api/objectives", relativeTo:entry)!.absoluteURL)
        request.setValue("Bearer "+key, forHTTPHeaderField: "Authorization")
        let session = URLSession(configuration: .ephemeral)
        defer { session.invalidateAndCancel() }
        window.performClose(nil)
        precondition(!window.isVisible)
        for _ in 0..<230 {
            try await Task.sleep(for:.seconds(1))
            precondition(!window.isVisible)
            let (body,_) = try await session.data(for:request)
            let state = try JSONSerialization.jsonObject(with:body) as! [String:Any]
            let node = state["node"] as! [String:Any]
            let job = node["job"] as! [String:Any]
            if let ms = job["ms"] as? Int {
                let usage = job["usage"] as! [String:Int]
                guard let talker = job["talkerMs"] as? Int, talker < ms, job["talker"] is String else { print("No early Talker reply"); exit(1) }
                print("Talker / load / hidden completion in ms",talker,job["loadMs"] ?? "-",ms,usage)
                guard let answer = job["outcome"] as? [String:Any], answer["route"] as? String == "local",
                      let text = answer["text"] as? String, resume ? text.lowercased().contains("bluebell") : text.contains("10"),
                      usage["completed"]! >= 4, usage["completionTokens"]! > 0 else {
                    let result = job["outcome"] as? [String:Any]
                    print("Missing reviewed result", result?["route"] ?? "no route", job["stage"] ?? "no stage")
                    exit(1)
                }
                print("Reviewed synthetic result",text)
                fflush(stdout)
                showNode()
                web.callAsyncJavaScript("""
                  for(let i=0;i<45;i++){
                    const artifact=document.querySelector('[data-agent=complete] .work-text')
                    const visible=artifact?.getClientRects().length && artifact.textContent===text
                    const hit = label => [...document.querySelectorAll('button:enabled')].find(x=>x.textContent.trim()===label||x.getAttribute('aria-label')===label)
                    if(resume){
                      if(!document.querySelector('.thread-source')&&!document.querySelector('[data-agent]'))return true
                      if(visible)hit('Forget draft')?.click()
                    }else if(document.querySelector('.thread-source')?.innerText.includes('Bluebell'))return true
                    else if(hit('Save project draft')){
                      const field=document.querySelector('[aria-label="Review draft"]')
                      if(!field.value.startsWith(text))return false
                      if(field.value.includes('Bluebell'))hit('Save project draft').click()
                      else{
                        Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(field,field.value+' Meet in room Bluebell.')
                        field.dispatchEvent(new Event('input',{bubbles:true}))
                      }
                    }
                    else if(visible)hit('Keep in project…')?.click()
                    if(i===44)return JSON.stringify({artifact:!!artifact,visible:!!visible,editor:!!hit('Save project draft'),stage:document.querySelector('[data-agent]')?.dataset.agent,hidden:document.hidden,buttons:[...document.querySelectorAll('.node-thread button')].map(b=>b.textContent),alert:document.querySelector('[role=alert]')?.textContent})
                    await new Promise(resolve=>setTimeout(resolve,150))
                  }
                  return false
                  """,arguments:["text":text,"resume":resume],in:nil,in:.page) { result in
                    guard case .success(let ok) = result, ok as? Bool == true, self.handoffs == 0 else {
                        print(result)
                        print("Missing local answer in UI")
                        exit(1)
                    }
                    print("PASS · real agent completed in background and showed its answer after reopen")
                    NSApp.terminate(nil)
                }
                return
            }
        }
        fatalError("Hidden inference timed out")
    }

    func smoke() {
        let phase = CommandLine.arguments[2]
        let start = CommandLine.arguments[2] == "start"
        let guestKey = String(repeating: "a", count: 64)
        let ownerKey = String(repeating: "b", count: 64)
        let owner = URL(string: "http://127.0.0.1:8080/objectives#"+ownerKey)!
        precondition(Self.guestCandidate(URL(string: "http://127.0.0.1:8081/#"+guestKey)!, owner: owner))
        for invalid in ["http://127.0.0.1:8080/#"+guestKey, "http://127.0.0.1:8081/#"+ownerKey,
                        "http://127.0.0.1:8081/?q=x#"+guestKey, "http://example.test:8081/#"+guestKey,
                        "http://127.0.0.1:8081/#short", "http://name@127.0.0.1:8081/#"+guestKey] {
            precondition(!Self.guestCandidate(URL(string: invalid)!, owner: owner))
        }
        // This target never opens the default browser. Test the actual handoff up to that boundary.
        for invalid in ["https://auth.openai.com.invalid/api/accounts/authorize",
                        "https://auth.openai.com/api/accounts/authorize?redirect_uri=https://example.invalid",
                        "file:///tmp/owner","https://chatgpt.com/settings/usage?untrusted"] {
            browser(URL(string: invalid)!, login: !invalid.contains("chatgpt.com"))
        }
        var samplePDF = "", recovery = ""
        #if DAILY
        if phase == "daily-restore" {
            recovery = try! String(contentsOf: backupFixture.appendingPathExtension("key"), encoding: .utf8)
            precondition(recovery.count == 43)
        }
        precondition(Self.repositorySource(URL(string: "https://github.com/Planetary-e/planetary/pull/42")!))
        precondition(!Self.repositorySource(URL(string: "https://github.com/Planetary-e/planetary/pull/42?x=1")!))
        precondition(!Self.repositorySource(URL(string: "https://example.org/Planetary-e/planetary/pull/42")!))
        let label = NSTextField(labelWithString: "Public sample")
        label.sizeToFit()
        let bytes = label.dataWithPDF(inside: label.bounds)
        samplePDF = bytes.base64EncodedString()
        precondition(Self.extractPDF(Data()) == nil)
        #endif
        print("Starting native checks",phase)
        fflush(stdout)
        DispatchQueue.main.asyncAfter(deadline: .now()+5) { [weak self] in
            self?.web?.evaluateJavaScript("JSON.stringify({hidden:document.hidden,step:window.fixtureStep})") { value, _ in
                print("Smoke progress", value as? String ?? "unavailable")
                fflush(stdout)
            }
        }
        #if VOICE
        let expectVoice = phase.hasPrefix("negotiation") || phase.hasPrefix("personal")
        #else
        let expectVoice = false
        #endif
        let exercise = """
        window.fixtureStep=0
        const wait = async fn => {
          window.fixtureStep++
          for (let i=0;i<180;i++) {
            const found = fn()
            if (found) return found
            await new Promise(resolve=>setTimeout(resolve,70))
          }
          throw Error('UI timeout')
        }
        const click = async name => (await wait(()=>[...document.querySelectorAll('button:enabled')].find(x=>(x.textContent.trim()===name||x.getAttribute('aria-label')===name)&&x.getClientRects().length))).click()
        const goal='Organize a marine acoustics pilot with a technician and a commercial partner'
        const fill = (field,value) => {
          Object.getOwnPropertyDescriptor(Object.getPrototypeOf(field),'value').set.call(field,value)
          field.dispatchEvent(new Event('input',{bubbles:true}))
        }
        if(!!window.webkit?.messageHandlers?.planetaryVoice!==expectVoice)throw Error('Voice isolation')
        if(expectVoice&&phase==='negotiation'){
          await wait(()=>document.querySelector('.compose button.mic'))
          const voice=window.webkit.messageHandlers.planetaryVoice
          const poll=await voice.postMessage({id:crypto.randomUUID(),op:'poll'})
          if(poll.state!=='idle')throw Error('Unexpected microphone state')
        }
        if(phase==='negotiation'){
          const canvas=document.createElement('canvas')
          canvas.width=720
          canvas.height=120
          const ctx=canvas.getContext('2d')
          ctx.fillStyle='white'
          ctx.fillRect(0,0,720,120)
          ctx.font='bold 54px Helvetica'
          ctx.fillStyle='black'
          ctx.fillText('Planetary 482',42,82)
          const field=await wait(()=>document.querySelector('.compose input[type=file]'))
          const bytes=Uint8Array.from(atob(canvas.toDataURL().split(',')[1]),x=>x.charCodeAt(0))
          const transfer=new DataTransfer()
          transfer.items.add(new File([bytes],'sample.png',{type:'image/png'}))
          field.files=transfer.files
          field.dispatchEvent(new Event('change',{bubbles:true}))
          await click('Use text only')
          await wait(()=>document.querySelector('.compose textarea')?.value.includes('482'))
        }
        if(phase.startsWith('daily')){
          // Simulate foreground and background in the disposable WebKit session.
          if(phase==='daily'||phase==='daily-restore'){
            Object.defineProperty(document,'hidden',{value:false,configurable:true})
          }
          const layer=await window.webkit.messageHandlers.planetaryPDF.postMessage(samplePDF)
          if(!layer.includes('Public sample'))throw Error('Missing PDF text')
          const project='Review Planetary public work'
          await wait(()=>document.body.textContent.includes('Public workspace'))
          await wait(()=>document.body.textContent.includes('Morning briefing'))
          const expand=async()=> {
            await click('Backup & recovery')
            const summary=await wait(()=>[...document.querySelectorAll('summary')].find(x=>x.textContent==='Back up or restore'))
            summary.click()
          }
          if(phase==='daily-restore'){
            if(document.querySelector('#rail .project'))return false
            await expand()
            const upload=await wait(()=>document.querySelector('input[name=file]'))
            window.webkit.messageHandlers.testFilePicker.postMessage('select')
            await wait(()=>upload.files.length===1)
            fill(document.querySelector('input[name=code]'),recovery)
            await click('Review backup')
            await wait(()=>document.body.textContent.includes('Public workspace restored'))
            await click('Close')
          }
          if(phase==='daily'){
            const composer=await wait(()=>document.querySelector('.compose textarea'))
            fill(composer,project)
            await wait(()=>document.querySelector('.compose button.send:enabled'))
            composer.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))
          }else await click(project)
          await wait(()=>document.querySelector('.bar h2')?.textContent===project)
          if(phase==='daily'){
            fill(await wait(()=>document.querySelector('.compose textarea')),'Review the public roadmap next')
            await click('Save update')
          }
          await wait(()=>document.body.textContent.includes('Review the public roadmap next'))
          if(phase==='daily'){
            await expand()
            await click('Create encrypted backup')
            const code=await wait(()=>document.querySelector('code[aria-label="Recovery code"]')?.textContent)
            await click('Download encrypted backup')
            await wait(()=>window.fixtureSaved)
            Object.defineProperty(document,'hidden',{value:true,configurable:true})
            document.dispatchEvent(new Event('visibilitychange'))
            await wait(()=>!document.querySelector('code[aria-label="Recovery code"]'))
            if(document.body.textContent.includes(code))return false
            return code
          }
          await click('Backup & recovery')
          await wait(()=>document.querySelector('dialog, [role=dialog]'))
          return !location.hash
        }
        if(phase.startsWith('negotiation')){
          Object.defineProperty(document,'hidden',{value:false,configurable:true})
          if(phase==='negotiation'){
            fill(await wait(()=>document.querySelector('.compose textarea')),goal)
            await click('Start project')
          }else if(!document.querySelector('.bar h2'))await click(goal)
          await wait(()=>document.querySelector('.bar h2')?.textContent===goal)
          fill(await wait(()=>document.querySelector('.compose textarea')),phase==='negotiation'?'I promised to send Ada the draft.':'Who is waiting on me?')
          await click('Review follow-ups on this Mac')
          if(phase==='negotiation'){
            await click('Review suggestion')
            await click('Save follow-up')
          }
          await wait(()=>document.querySelector('.follow-entry')?.textContent.includes('Ada'))
          await wait(()=>document.querySelector('.compose textarea')?.value==='')
          await click('Actions')
          const summary=await wait(()=>document.querySelector('.negotiation summary'))
          summary.click()
          const has=label=>summary.textContent.includes(label)
          if(phase==='negotiation'){
            if(!has('Learning off'))return false
            await click('Remember counts')
            await wait(()=>has('Learning only'))
            await click('Try package check')
            await wait(()=>has('Package check'))
          }else{
            if(!has('Package check'))return false
            await click('Disable advice')
            await wait(()=>has('Learning only'))
            await click('Restore previous method')
            await wait(()=>has('Package check'))
            await click('Forget negotiation learning')
            await wait(()=>has('Learning off'))
          }
          await click('Compare options')
          await wait(()=>document.querySelector('.compose textarea')?.value.includes('unconfirmed offers'))
          return !document.querySelector('[data-agent]') && !document.querySelector('dialog[open]')
        }
        if(phase.startsWith('personal')){
          const agenda='Create a short agenda for a 30 minute team workshop. Reserve 10 minutes for introductions and split the remaining time equally between planning and questions.'
          const state=async()=>await (await fetch('/api/objectives',{headers:{authorization:'Bearer '+sessionStorage.getItem('planetary.first-owner')}})).json()
          await wait(()=>document.querySelector('.compose textarea'))
          const s=await state()
          if(!s.node?.enabled||s.node.job||s.view.notes.length||s.view.relationships.length)return false
          if(phase==='personal-resume'){
            await click(agenda)
            await wait(()=>document.querySelector('.bar h2')?.textContent===agenda)
            await wait(()=>document.querySelector('.thread-source')?.innerText.includes('10'))
            if(document.querySelector('[data-agent]')||s.view.current.contacts.length||s.view.current.canAskGuest)return false
            fill(document.querySelector('.compose textarea'),'Write a one sentence welcome for our workshop including the room name from my saved draft.')
            await click('Ask Gemma on this Mac')
            await wait(()=>document.querySelector('[data-agent=intake]'))
            return true
          }
          if(s.view.goals.length)return false
          await click('Choose AI')
          await click('Custom')
          await wait(()=>document.querySelectorAll('.role-choice select').length===4)
          for(const role of ['talker','judge','doer','reviewer']){
            if(document.getElementById('model-'+role)?.value!=='gemma')return false
          }
          await click('Cancel')
          await wait(()=>!document.querySelector('.role-editor'))
          fill(document.querySelector('.compose textarea'),agenda)
          const submitted=performance.now()
          await click('Ask Gemma on this Mac')
          await wait(()=>document.querySelector('[data-receipt=local]'))
          if(performance.now()-submitted>1000)return false
          await wait(()=>document.querySelector('[data-agent=intake]'))
          return true
        }
        if(start){
          await click('Hide sidebar')
          await click('Show sidebar')
          await click('Memory')
          await wait(()=>document.querySelector('dialog[open]')?.innerText.includes('Private memory'))
          await click('Close')
          await click('Assistance & privacy')
          await click('I use ChatGPT')
          await click('Sign in with ChatGPT')
          await click('Cancel sign-in')
          await wait(()=>document.body.innerText.includes('No account connected.'))
          await click('Continue without AI')
          await click('Close')
          fill(await wait(()=>document.querySelector('.compose textarea')),goal)
          // Test both states explicitly. A locked build host can keep a
          // disposable WebKit window hidden for the whole rehearsal.
          Object.defineProperty(document,'hidden',{value:true,configurable:true})
          await click('Start project')
          const before=await (await fetch('/api/objectives',{headers:{authorization:'Bearer '+sessionStorage.getItem('planetary.first-owner')}})).json()
          if(before.view.goals.length||document.querySelector('.compose textarea')?.value!==goal)return false
          Object.defineProperty(document,'hidden',{value:false,configurable:true})
          await click('Start project')
          await wait(()=>document.querySelector('.brief'))
          if (document.querySelector('.compose select,dialog[open]')) return false
          await click('Confirm this goal')
        } else {
          await click(goal)
        }
        await wait(()=>document.querySelector('.bar h2')?.textContent===goal)
        await wait(()=>document.querySelector('.brief'))
        if(start){
          await click('Ask a guest')
          fill(await wait(()=>document.querySelector('dialog input')),'Can you discuss a public pilot this week?')
          await click('Review email')
          await click('Edit question')
          await click('Review email')
          await click('Send this test email')
          await wait(()=>document.body.textContent.includes('20 minutes on Friday'))
        } else if(document.body.textContent.includes('20 minutes on Friday')) return false
        const {eight}=await (await fetch('/api/objectives',{headers:{authorization:'Bearer '+sessionStorage.getItem('planetary.first-owner')}})).json()
        return !location.hash && eight.config.ready && eight.config.prefs.share==='nothing' &&
          eight.auth.state==='disconnected' && !eight.config.log.length && !eight.config.prefs.euros
        """
        web.callAsyncJavaScript(exercise, arguments: ["start": start,"phase": phase,"samplePDF": samplePDF,"recovery":recovery,"expectVoice":expectVoice], in: nil, in: .page) { result in
            #if DAILY
            if phase == "daily", case .success(let value) = result, let code = value as? String, code.count == 43 {
                precondition(self.handoffs == 0)
                try! code.write(to: self.backupFixture.appendingPathExtension("key"), atomically: true, encoding: .utf8)
                print("PASS · encrypted file downloaded by WebKit")
                fflush(stdout)
                NSApp.terminate(nil)
                return
            }
            #endif
            guard case .success(let ok) = result, ok as? Bool == true, self.handoffs == (start ? 1 : 0) else {
                if case .failure(let error) = result {
                    let line = (error as NSError).userInfo["WKJavaScriptExceptionLineNumber"] as? Int
                    print("Script failed on line",line ?? -1)
                }
                print("Mac WebKit check failed. Browser handoffs",self.handoffs)
                exit(1)
            }
            if phase.hasPrefix("personal") {
                Task {
                    do { try await self.checkBackground(resume:phase == "personal-resume") }
                    catch { fatalError("Background worker check failed") }
                }
                return
            }
            if phase.hasPrefix("daily") {
                print("PASS · public project, update and recovery access",phase)
            } else if phase.hasPrefix("negotiation") {
                print(phase == "negotiation" ? "PASS · enabled per-project advice and inserted an unsent draft" : "PASS · restored, disabled, reversed and forgot advice after restart")
            } else {
                print(start ? "PASS · isolated browser handoff, cancellation, offline objective, local test email" : "PASS · reopened saved objective with no sharing or model calls")
            }
            NSApp.terminate(nil)
        }
    }
}
#endif
