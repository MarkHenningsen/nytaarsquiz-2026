// Local TV playback. No audio or file names travel over Socket.IO.
const tvMusic=(()=>{
 const key='tv:midnat26:v1'
 // Integrated loudness of the first 20 seconds in point order.
 const levels=[-12.8,-11.1,-23.9,-10.5,-11.8]
 let ctx,source,tracks,sequence=0,ready
 const menu=document.createElement('button')
 const dialog=document.createElement('dialog')
 function label(){
   menu.textContent=tracks?(ctx?.state==='running'?'Musik · 5/5':'Aktivér musik'):'Indlæs musik'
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
 function init(){
   menu.className='tvMusic alt'
   document.querySelector('header').insertBefore(menu,document.querySelector('#status'))
   label()
   dialog.className='musicSetup'
   dialog.innerHTML='<h2>Musik på TV</h2><p>Vælg hele ZIP-filen uden at pakke den ud. Musikken gemmes kun i denne browser.</p><input aria-label="Vælg musikpakke" type="file" accept=".zip"><p role="status"></p><button class="alt" id="removePack">Fjern musik</button><button id="donePack">Luk</button>'
   document.body.append(dialog)
   const status=dialog.querySelector('[role=status]'),input=dialog.querySelector('input'),remove=dialog.querySelector('#removePack')
   menu.onclick=async()=>{
     await unlock()
     await ready
     label()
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
       label();remove.hidden=false
       status.textContent='Alle fem sange er klar.'
       try{await music.save([[key,file]])}catch{status.textContent='Klar i denne fane. Vælg filen igen efter en genindlæsning.'}
     }catch{status.textContent='Kunne ikke læse filen. Vælg den originale ZIP-fil til Midnat 26.'}
     finally{input.value='';input.disabled=remove.disabled=false}
   }
   remove.onclick=async()=>{
     try{await music.save([[key,null]])}catch{status.textContent='Kunne ikke slette den gemte pakke.';return}
     tracks=null;stop();label();remove.hidden=true;status.textContent='Musikken er fjernet.'
   }
   ready=music.stored('get',key).then(async file=>{
     if(file){
       menu.textContent='Klargør musik…'
       tracks=await prepare(file,status)
     }
   }).catch(()=>{}).finally(label)
 }
 async function update(s){
   stop()
   const token=sequence
   menu.hidden=!['lobby','board'].includes(s.phase)
   if(menu.hidden&&dialog.open)dialog.close()
   const panel=document.querySelector('#tvPlayback')
   if(!panel||s.phase!=='open'||s.id>=5)return
   await ready
   if(!tracks||token!==sequence)return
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
 return {init,update,stop}
})()
