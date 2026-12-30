// Only the host's browser stores video choices. Never put them into game state.
const music=(()=>{
 const key='midnat26.youtube.v1'
 function read(){
   try{return JSON.parse(localStorage.getItem(key))||{}}catch{return {}}
 }
 function parse(value){
   try{
     const u=new URL(value)
     if(u.protocol!=='https:')return
     const domain=u.hostname.replace(/^(www|m|music)\./,'')
     const [,path,part]=u.pathname.split('/')
     let id
     if(domain==='youtu.be')id=path
     if(domain==='youtube.com'||domain==='youtube-nocookie.com'){
       if(path==='watch')id=u.searchParams.get('v')
       else if(['embed','shorts','live'].includes(path))id=part
     }
     if(!/^[a-zA-Z0-9_-]{11}$/.test(id||''))return
     const t=u.searchParams.get('t')||u.searchParams.get('start')||'0'
     const match=t.match(/^(?:(\d+)h)?(?:(\d+)m)?(\d*)s?$/)
     const start=match?Math.min(86400,(+match[1]||0)*3600+(+match[2]||0)*60+(+match[3]||0)):0
     return {id,start}
   }catch{return}
 }
 const videoKey='midnat26.showVideo'
 let db,player,objectURL
 function openDB(){
   return db??=new Promise((resolve,reject)=>{
     const req=indexedDB.open('midnat26-sound',1)
     req.onupgradeneeded=()=>req.result.createObjectStore('clips')
     req.onsuccess=()=>resolve(req.result)
     req.onerror=()=>reject(req.error)
   })
 }
 async function stored(action,name){
   const store=(await openDB()).transaction('clips').objectStore('clips')
   return new Promise((resolve,reject)=>{
     const req=action==='keys'?store.getAllKeys():store.get(name)
     req.onsuccess=()=>resolve(req.result)
     req.onerror=()=>reject(req.error)
   })
 }
 async function save(changes){
   if(!changes.length)return
   const tx=(await openDB()).transaction('clips','readwrite')
   const store=tx.objectStore('clips')
   for(const [name,file] of changes)file?store.put(file.slice(0,file.size,file.type),name):store.delete(name)
   return new Promise((resolve,reject)=>{
     tx.oncomplete=resolve
     tx.onabort=()=>reject(tx.error)
   })
 }
 function stop(){
   if(player){player.pause();player.removeAttribute('src');player.load();player=null}
   if(objectURL)URL.revokeObjectURL(objectURL)
   objectURL=null
 }
 async function start(s){
   const panel=document.querySelector('#songSound')
   if(!panel)return
   const name=s.songs[s.track]
   let file
   try{file=await stored('get',name)}catch{
     if(panel.isConnected)panel.textContent='Kan ikke åbne lokale lydfiler.'
     return
   }
   if(!panel.isConnected||remaining()<=0)return
   if(file){
     objectURL=URL.createObjectURL(file)
     const sound=player=new Audio(objectURL)
     sound.onloadedmetadata=()=>{
       const elapsed=(s.startMs+performance.now()-openedAt)/1000
       if(elapsed>.5&&elapsed<sound.duration)sound.currentTime=elapsed
     }
     const toggle=document.createElement('button')
     toggle.className='alt'
     toggle.textContent='▶ Afspil lyd'
     sound.onplaying=()=>toggle.textContent='Ⅱ Pause'
     sound.onpause=()=>toggle.textContent='▶ Afspil lyd'
     sound.onerror=()=>toggle.textContent='Lydfilen kunne ikke afspilles'
     const play=()=>sound.play().catch(()=>{if(!sound.error)toggle.textContent='▶ Start lyden'})
     toggle.onclick=()=>sound.paused?play():sound.pause()
     panel.append(toggle)
     play()
   }else if(!s.bonus&&localStorage.getItem(videoKey)==='yes')panel.innerHTML=embed(s)
 }
 function setup(s){
   const dialog=document.createElement('dialog')
   dialog.className='musicSetup'
   dialog.innerHTML='<form><h2>Musik på værtsmobilen</h2><p>Vælg egne lydfiler uden video. De gemmes kun i denne browser. Tomme felter bruger tekstspørgsmål.</p><section></section><label><input id="showVideo" type="checkbox"> Tillad synlig YouTube-video på værtsmobilen, når lydfil mangler</label><div id="videos" hidden></div><p role="alert"></p><div class="row"><button>Gem</button><button type="button" class="alt">Annuller</button></div></form>'
   const saved=read()
   const checkbox=dialog.querySelector('#showVideo'),videos=dialog.querySelector('#videos')
   checkbox.checked=localStorage.getItem(videoKey)==='yes'
   checkbox.onchange=()=>videos.hidden=!checkbox.checked
   checkbox.onchange()
   const fields=s.songs.map((name,i)=>{
     const title=(i+1)*100+' · '+name
     const row=document.createElement('label')
     row.textContent=title
     const file=document.createElement('input')
     file.type='file';file.accept='audio/*'
     const remove=document.createElement('label')
     remove.hidden=true
     remove.innerHTML='<input type="checkbox"> Fjern gemt lyd'
     row.append(file);dialog.querySelector('section').append(row,remove)
     file.onchange=()=>{remove.firstChild.checked=false}
     const label=document.createElement('label')
     label.textContent=title
     const input=document.createElement('input')
     input.type='text';input.inputMode='url';input.placeholder='https://youtu.be/…';input.value=saved[name]||''
     input.oninput=()=>input.setCustomValidity('')
     label.append(input);videos.append(label)
     return {name,file,input,remove}
   })
   const error=dialog.querySelector('[role=alert]')
   stored('keys').then(keys=>{
     for(const f of fields)if(keys.includes(f.name))f.remove.hidden=false
   }).catch(()=>error.textContent='Lokal lydlagring er ikke tilgængelig.')
   dialog.querySelector('form').onsubmit=async e=>{
     e.preventDefault()
     const data={},changes=[]
     for(const {name,file,input,remove} of fields){
       if(remove.firstChild.checked)changes.push([name,null])
       else if(file.files.length)changes.push([name,file.files[0]])
       const v=input.value.trim()
       if(!v||!checkbox.checked)continue
       const video=parse(v)
       if(!video){input.setCustomValidity('Indsæt et gyldigt YouTube-link til én video.');input.reportValidity();return}
       data[name]='https://youtu.be/'+video.id+'?t='+video.start
     }
     try{
       await save(changes)
       if(checkbox.checked)localStorage.setItem(key,JSON.stringify(data))
       localStorage.setItem(videoKey,checkbox.checked?'yes':'no')
     }catch{error.textContent='Kunne ikke gemme. Tjek ledig plads og browserens indstillinger.';return}
     dialog.close()
   }
   dialog.querySelector('.alt').onclick=()=>dialog.close()
   dialog.onclose=()=>dialog.remove()
   document.body.append(dialog);dialog.showModal()
 }
 function embed(s){
   const video=parse(read()[s.songs[s.track]])
   if(!video)return ''
   return '<iframe id="youtube" title="YouTube på værtsmobilen" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/'+video.id+'?autoplay=1&amp;playsinline=1&amp;start='+video.start+'"></iframe><p class="playNote">Tryk på ▶ i videoen, hvis den ikke starter.</p>'
 }
 return {setup,start,stop,stored,save}
})()
