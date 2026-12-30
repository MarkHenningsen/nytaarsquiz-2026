// Local TV playback. No audio or file names travel over Socket.IO.
const tvMusic=(()=>{
 const musicKey='tv:midnat26:unlock:v1'
 const key='tv:midnat26:v1'
 // Integrated loudness of the full tracks in point order.
 const levels=[-9.8,-10.1,-16.9,-6.5,-8.0,-13.5,-9.4,-9.3,-9.3,-11.5]
 let ctx,source,tracks,sequence=0,ready,enabled=false,loading=true
 const menu=document.createElement('button')
 const dialog=document.createElement('dialog')
 function label(){
   const active=enabled&&ctx?.state==='running'
   const mode=loading?'loading':!tracks?'locked':!active?'silent':bonusTracks.size<5?'partial':'ready'
   const hint=loading?'Klargør musik…':!tracks?'Lås musik op':!active?'Aktivér og test lyd':
     'Lyd klar · Hovedspil 5/5 · Lynquiz '+bonusTracks.size+'/5 · Åbn lydindstillinger'
   const marks={
     loading:'M16 12h.1m3 0h.1m3 0h.1',
     locked:'M15 11h7v7h-7z M16.5 11V9a2 2 0 0 1 4 0v2',
     silent:'M16 9l6 6m0-6-6 6',
     partial:'M19 7v6m0 4v.1',
     ready:'M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14'
   }
   menu.title=hint
   menu.setAttribute('aria-label',hint)
   menu.dataset.sound=mode
   menu.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M2 9h4l6-5v16l-6-5H2z '+marks[mode]+'"/></svg>'
 }
 function beep(test=false){
   if(ctx?.state!=='running')return
   const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
   osc.frequency.value=620
   gain.gain.setValueAtTime(.14,now)
   gain.gain.exponentialRampToValueAtTime(.001,now+(test?.65:.25))
   osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(now+.7)
 }
 async function unlock(){
   ctx??=new AudioContext()
   await ctx.resume()
   enabled=true
   label()
 }
 // Short synthetic sound effects, independent of the selected music.
 function cue(kind){
   if(ctx?.state!=='running')return
   const [from,to,length,volume]={
     right:[520,1240,.33,.13],wrong:[210,75,.38,.14],
     tick:[920,740,.065,.06],timeout:[420,110,.75,.16]
   }[kind]
   const osc=ctx.createOscillator(),gain=ctx.createGain(),now=ctx.currentTime
   osc.type=kind==='wrong'?'triangle':'sine'
   osc.frequency.setValueAtTime(from,now)
   osc.frequency.exponentialRampToValueAtTime(to,now+length*.75)
   gain.gain.setValueAtTime(0,now)
   gain.gain.linearRampToValueAtTime(volume,now+.009)
   gain.gain.exponentialRampToValueAtTime(.0001,now+length)
   osc.connect(gain).connect(ctx.destination);osc.start();osc.stop(now+length)
 }
 function stop(){
   sequence++
   if(source){source.stop();source.disconnect();source=null}
 }
 // The private pack is a ZIP_STORED archive with exactly 100.mp3 … 500.mp3.
 async function unpack(file){
   if(!file||file.size>80000000)throw Error('Ugyldig musikpakke')
   const clips=[]
   let offset=0
   for(let n=1;n<=5;n++){
     const header=new DataView(await file.slice(offset,offset+37).arrayBuffer())
     const size=header.getUint32(18,true)
     const name=new TextDecoder().decode(new Uint8Array(header.buffer,30))
     if(header.getUint32(0,true)!==0x04034b50||header.getUint16(6,true)!==0||
        header.getUint16(8,true)!==0||header.getUint16(26,true)!==7||
        header.getUint16(28,true)!==0||name!==n+'00.mp3'||!size||
        size!==header.getUint32(22,true)||offset+37+size>file.size)throw Error('Ugyldig pakke')
     offset+=37
     clips.push(file.slice(offset,offset+size,'audio/mpeg'))
     offset+=size
   }
   return clips
 }
 async function prepare(file,status){
   const parts=await unpack(file)
   const clips=[]
   ctx??=new AudioContext()
   for(const [i,track] of parts.entries()){
     status.textContent='Gør lyd klar · '+(i+1)+' af 5'
     const decoded=await ctx.decodeAudioData(await track.arrayBuffer())
     if(decoded.duration<100)throw Error('For kort lydfil')
     clips.push(decoded)
   }
   return clips
 }
 async function automatic(code,status){
   if(!/^[A-Za-z0-9_-]{22}$/.test(code)||!crypto.subtle)throw Error('Ugyldig kode eller manglende HTTPS')
   const raw=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')+'=='),c=>c.charCodeAt(0))
   const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
   ctx??=new AudioContext()
   let done=0
   async function decode(i){
     const path=i<5?(i+1)+'00':'lyn'+(i-4)
     const response=await fetch('/music26/'+path+'.bin',{cache:'no-cache',signal:AbortSignal.timeout(30000)})
     if(!response.ok)throw Error('Mangler klip')
     const data=new Uint8Array(await response.arrayBuffer())
     const clip=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},secret,data.slice(12))
     const buffer=await ctx.decodeAudioData(clip)
     if(buffer.duration<(i<5?100:29.95))throw Error('For kort lydfil')
     status.textContent='Klargør musik · '+(++done)+' af 10'
     return buffer
   }
   const result=await Promise.all(levels.slice(0,5).map((_,i)=>decode(i)))
   const extra=await Promise.allSettled(levels.slice(5).map((_,i)=>decode(i+5)))
   tracks=result
   extra.forEach((item,i)=>{
     if(item.status==='fulfilled')bonusTracks.set(i+5,item.value)
   })
   status.textContent='Hovedspil 5/5 · Lynquiz '+bonusTracks.size+'/5'
   try{localStorage.setItem(musicKey,code)}catch{}
 }
 const bonusKey=i=>'lyn2026:v1:'+i
 const bonusTracks=new Map()
 async function bonusBuffer(i,file){
   if(!file&&bonusTracks.has(i))return bonusTracks.get(i)
   const blob=file||await music.stored('get',bonusKey(i))
   if(!blob)return
   ctx??=new AudioContext()
   const decoded=await ctx.decodeAudioData(await blob.arrayBuffer())
   if(decoded.duration<29.95)throw Error('Kort klip')
   if(file)await music.save([[bonusKey(i),file]])
   bonusTracks.set(i,decoded)
   label()
   return decoded
 }
 function setupBonus(){
   const details=document.createElement('details')
   details.innerHTML='<summary>Lynquiz · lokal reserve</summary><p>Vælg mindst 30 sekunders lyd pr. klip på TV-computeren. Tiden følger de oprindelige kliplængder. Filerne gemmes i denne browser.</p>'
   dialog.querySelector('#donePack').before(details)
   for(let i=5;i<10;i++){
     const row=document.createElement('label')
     row.textContent='Lynklip '+(i-4)+' · '
     const file=document.createElement('input'),status=document.createElement('span')
     file.type='file';file.accept='audio/*'
     row.append(status,file);details.append(row)
     music.stored('get',bonusKey(i)).then(blob=>{
       if(!file.files.length)status.textContent=blob?'Gemt':'Mangler'
     }).catch(()=>status.textContent='Lager utilgængeligt')
     file.onchange=async()=>{
       if(!file.files.length)return
       status.textContent='Klargør…';file.disabled=true
       try{await bonusBuffer(i,file.files[0]);status.textContent='Gemt'}
       catch{status.textContent='Ikke gemt. Vælg mindst 30 sekunders lyd.'}
       finally{file.disabled=false}
     }
   }
 }
 function init(){
   menu.className='tvMusic alt'
   document.querySelector('header').insertBefore(menu,document.querySelector('#status'))
   label()
   dialog.className='musicSetup'
   dialog.innerHTML='<h2>Musik på TV</h2><p>Indtast musikkoden én gang. Alle ti klip hentes automatisk på denne enhed.</p><form><input type="password" aria-label="Musikkode" placeholder="Musikkode" autocomplete="off" required><button>Hent og aktivér</button></form><p role="status"></p><details><summary>Brug lokal ZIP i stedet</summary><input aria-label="Vælg musikpakke" type="file" accept=".zip"></details><button class="alt" id="removePack">Glem musik på denne enhed</button><button id="donePack">Luk</button>'
   document.body.append(dialog)
   setupBonus()
   const status=dialog.querySelector('[role=status]'),input=dialog.querySelector('[type=file]'),remove=dialog.querySelector('#removePack')
   const form=dialog.querySelector('form'),codeInput=form.querySelector('input')
   const message='Kunne ikke hente musikken. Tjek koden og internetforbindelsen.'
   form.onsubmit=async e=>{
     e.preventDefault()
     const code=codeInput.value.trim()
     codeInput.value=''
     form.querySelector('button').disabled=input.disabled=remove.disabled=true
     try{
       await unlock()
       await automatic(code,status)
       label();remove.hidden=false;form.hidden=true
       status.textContent='Alle fem sange er klar.'
     }catch{status.textContent=message}
     finally{form.querySelector('button').disabled=input.disabled=remove.disabled=false}
   }
   menu.onclick=async()=>{
     const activateOnly=!enabled||ctx?.state!=='running'
     await unlock()
     beep(true)
     await ready
     label()
     if((activateOnly&&tracks)||menu.hidden)return
     form.hidden=!!tracks
     remove.hidden=!tracks
     if(tracks)status.textContent='Hovedspil 5/5 · Lynquiz '+bonusTracks.size+'/5. Du bør høre en kort testtone.'
     dialog.showModal()
   }
   dialog.querySelector('#donePack').onclick=()=>dialog.close()
   dialog.onclose=resumeMusic
   function resumeMusic(){
     if(tracks&&state?.phase==='open'&&state.track!=null&&remaining()>0){
       document.querySelector('#tvPlayback')?.replaceChildren()
       update(state)
     }
   }
   input.onchange=async()=>{
     const file=input.files[0]
     if(!file)return
     input.disabled=remove.disabled=true
     try{
       tracks=await prepare(file,status)
       localStorage.removeItem(musicKey);form.hidden=true
       label();remove.hidden=false
       status.textContent='Alle fem sange er klar.'
       try{await music.save([[key,file]])}catch{status.textContent='Klar i denne fane. Vælg filen igen efter en genindlæsning.'}
     }catch{status.textContent='Kunne ikke læse filen. Vælg den originale ZIP-fil til Midnat 26.'}
     finally{input.value='';input.disabled=remove.disabled=false}
   }
   remove.onclick=async()=>{
     try{await music.save([[key,null]])}catch{status.textContent='Kunne ikke slette den gemte pakke.';return}
     localStorage.removeItem(musicKey);form.hidden=false;tracks=null;bonusTracks.clear();stop();label();remove.hidden=true;status.textContent='Musikken er fjernet.'
   }
   const supplied=new URLSearchParams(location.hash.slice(1)).get('musik')
   if(supplied!==null)history.replaceState(null,'',location.pathname+location.search)
   window.addEventListener('hashchange',()=>{
     if(new URLSearchParams(location.hash.slice(1)).has('musik'))location.reload()
   })
   ready=(async()=>{
     label()
     let code=supplied
     if(!code)try{code=localStorage.getItem(musicKey)}catch{}
     if(code){
       try{await automatic(code,status);return}
       catch{status.textContent=message}
     }
     const file=await music.stored('get',key)
     if(file)tracks=await prepare(file,status)
   })().catch(()=>{status.textContent=message}).finally(()=>{loading=false;label()})
 }
 async function update(s){
   stop()
   const token=sequence
   menu.hidden=!['lobby','board','end','bonus-ready'].includes(s.phase)
   if(menu.hidden&&dialog.open&&s.phase!=='open')dialog.close()
   const panel=document.querySelector('#tvPlayback')
   if(!panel||s.phase!=='open'||s.track==null||!remaining())return
   await ready
   if(token!==sequence)return
   let buffer
   if(s.bonus){
     try{buffer=await bonusBuffer(s.track)}catch{}
     if(token!==sequence)return
     if(!buffer){panel.textContent='Lynklip '+(s.track-4)+' · Afspil fra værten';return}
   }else if(!tracks){
     panel.innerHTML='<button class="alt">Lås musik op på TV’et</button>'
     panel.firstChild.onclick=()=>{menu.hidden=false;menu.click()}
     return
   }
   const retry=()=>{
     if(token!==sequence||!panel.isConnected)return
     panel.innerHTML='<button class="alt">▶ Start lyd</button>'
     panel.firstChild.onclick=async()=>{await unlock();panel.replaceChildren();update(s)}
   }
   if(ctx?.state!=='running')return retry()
   try{
     buffer??=tracks[s.track]
     if(token!==sequence||!panel.isConnected)return
     const elapsed=Math.max(0,(performance.now()-openedAt)/1000)
     const offset=s.startMs/1000+(elapsed<.5?0:elapsed)
     if(elapsed>=s.durationMs/1000||offset>=buffer.duration)return
     const gain=ctx.createGain(),now=ctx.currentTime
     const duration=Math.min(s.durationMs/1000-elapsed,buffer.duration-offset)
     const volume=Math.pow(10,(-17-levels[s.track])/20)
     gain.gain.setValueAtTime(volume,now)
     gain.gain.setValueAtTime(volume,now+Math.max(0,duration-.3))
     gain.gain.linearRampToValueAtTime(0,now+duration)
     const node=source=ctx.createBufferSource()
     node.buffer=buffer
     node.connect(gain).connect(ctx.destination)
     node.onended=()=>{gain.disconnect();if(source===node)source=null}
     node.start(now,offset,duration)
   }catch{retry()}
 }
 return {init,update,stop,beep,cue}
})()
