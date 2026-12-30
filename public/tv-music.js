// Local TV playback. No audio or file names travel over Socket.IO.
const tvMusic=(()=>{
 const musicKey='tv:midnat26:unlock:v1'
 const key='tv:midnat26:v1'
 // Integrated loudness of the first 20 seconds in point order.
 const levels=[-12.8,-11.1,-23.9,-10.5,-11.8]
 let ctx,source,tracks,sequence=0,ready
 const menu=document.createElement('button')
 const dialog=document.createElement('dialog')
 function label(){
   menu.textContent=tracks?(ctx?.state==='running'?'Musik · 5/5':'Aktivér musik'):'Lås musik op'
 }
 function unlock(){
   ctx??=new AudioContext()
   return ctx.resume()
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
     if(decoded.duration<20)throw Error('For kort lydfil')
     const clip=ctx.createBuffer(decoded.numberOfChannels,20*decoded.sampleRate,decoded.sampleRate)
     for(let ch=0;ch<decoded.numberOfChannels;ch++){
       clip.copyToChannel(decoded.getChannelData(ch).subarray(0,clip.length),ch)
     }
     clips.push(clip)
   }
   return clips
 }
 async function automatic(code,status){
   if(!/^[A-Za-z0-9_-]{22}$/.test(code)||!crypto.subtle)throw Error('Ugyldig kode eller manglende HTTPS')
   const raw=Uint8Array.from(atob(code.replace(/-/g,'+').replace(/_/g,'/')+'=='),c=>c.charCodeAt(0))
   const secret=await crypto.subtle.importKey('raw',raw,'AES-GCM',false,['decrypt'])
   ctx??=new AudioContext()
   let done=0
   const result=await Promise.all(levels.map(async (_,i)=>{
     const response=await fetch('/tracks/'+(i+1)+'00.bin')
     if(!response.ok)throw Error('Mangler klip')
     const data=new Uint8Array(await response.arrayBuffer())
     const clip=await crypto.subtle.decrypt({name:'AES-GCM',iv:data.slice(0,12)},secret,data.slice(12))
     const buffer=await ctx.decodeAudioData(clip)
     if(buffer.duration<19.9)throw Error('For kort lydfil')
     status.textContent='Klargør musik · '+(++done)+' af 5'
     return buffer
   }))
   tracks=result
   try{localStorage.setItem(musicKey,code)}catch{}
 }
 function init(){
   menu.className='tvMusic alt'
   document.querySelector('header').insertBefore(menu,document.querySelector('#status'))
   label()
   dialog.className='musicSetup'
   dialog.innerHTML='<h2>Musik på TV</h2><p>Indtast musikkoden én gang. De fem klip hentes automatisk på denne enhed.</p><form><input type="password" aria-label="Musikkode" placeholder="Musikkode" autocomplete="off" required><button>Hent og aktivér</button></form><p role="status"></p><details><summary>Brug lokal ZIP i stedet</summary><input aria-label="Vælg musikpakke" type="file" accept=".zip"></details><button class="alt" id="removePack">Glem musik på denne enhed</button><button id="donePack">Luk</button>'
   document.body.append(dialog)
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
     const activateOnly=tracks&&ctx?.state!=='running'
     await unlock()
     await ready
     label()
     if(activateOnly||menu.hidden)return
     form.hidden=!!tracks
     remove.hidden=!tracks
     status.textContent=tracks?'Alle fem sange er klar.':''
     dialog.showModal()
   }
   dialog.querySelector('#donePack').onclick=()=>dialog.close()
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
     localStorage.removeItem(musicKey);form.hidden=false;tracks=null;stop();label();remove.hidden=true;status.textContent='Musikken er fjernet.'
   }
   const supplied=new URLSearchParams(location.hash.slice(1)).get('musik')
   if(supplied!==null)history.replaceState(null,'',location.pathname+location.search)
   ready=(async()=>{
     menu.textContent='Klargør musik…'
     const code=supplied||localStorage.getItem(musicKey)
     if(code){
       try{await automatic(code,status);return}
       catch{status.textContent=message}
     }
     const file=await music.stored('get',key)
     if(file)tracks=await prepare(file,status)
   })().catch(()=>{status.textContent=message}).finally(label)
 }
 async function update(s){
   stop()
   const token=sequence
   menu.hidden=!['lobby','board'].includes(s.phase)
   if(menu.hidden&&dialog.open)dialog.close()
   const panel=document.querySelector('#tvPlayback')
   if(!panel||s.phase!=='open'||s.id>=5)return
   await ready
   if(token!==sequence)return
   if(!tracks){panel.textContent='Musikken er ikke låst op på denne enhed.';return}
   const retry=()=>{
     if(token!==sequence||!panel.isConnected)return
     panel.innerHTML='<button class="alt">▶ Start lyd</button>'
     panel.firstChild.onclick=async()=>{await unlock();panel.replaceChildren();update(s)}
   }
   if(ctx?.state!=='running')return retry()
   try{
     const buffer=tracks[s.id]
     if(token!==sequence||!panel.isConnected)return
     const elapsed=Math.max(0,(performance.now()-openedAt)/1000)
     const offset=elapsed<.5?0:elapsed
     if(offset>=20||offset>=buffer.duration)return
     const gain=ctx.createGain(),now=ctx.currentTime
     const duration=Math.min(20-elapsed,buffer.duration-offset)
     const volume=Math.pow(10,(-20-levels[s.id])/20)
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
 return {init,update,stop,enable:()=>unlock().then(label)}
})()
