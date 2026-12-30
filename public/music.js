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
 function count(s){const saved=read();return s.songs.filter(name=>parse(saved[name])).length}
 function setup(s){
   const dialog=document.createElement('dialog')
   dialog.className='musicSetup'
   dialog.innerHTML='<form><h2>Musik på værtsmobilen</h2><p>Indsæt dine YouTube-links. De gemmes kun i denne browser. Lad feltet stå tomt for at spille med tekst alene.</p><section></section><p role="alert"></p><div class="row"><button>Gem</button><button type="button" class="alt">Annuller</button></div></form>'
   const saved=read()
   const fields=s.songs.map((name,i)=>{
     const label=document.createElement('label')
     label.textContent=(i+1)*100+' · '+name
     const input=document.createElement('input')
     input.type='url';input.placeholder='https://youtu.be/…';input.value=saved[name]||''
     input.oninput=()=>input.setCustomValidity('')
     label.append(input);dialog.querySelector('section').append(label)
     return input
   })
   dialog.querySelector('form').onsubmit=e=>{
     e.preventDefault()
     const data={}
     for(const [i,input] of fields.entries()){
       const v=input.value.trim()
       if(!v)continue
       const video=parse(v)
       if(!video){input.setCustomValidity('Indsæt et gyldigt YouTube-link til én video.');input.reportValidity();return}
       data[s.songs[i]]='https://youtu.be/'+video.id+'?t='+video.start
     }
     try{localStorage.setItem(key,JSON.stringify(data))}catch{
       dialog.querySelector('[role=alert]').textContent='Browseren tillader ikke lokal lagring.';return
     }
     const button=document.querySelector('[data-act=music]')
     if(button)button.textContent='YouTube · '+count(s)+' af 5 sange'
     dialog.close()
   }
   dialog.querySelector('.alt').onclick=()=>dialog.close()
   dialog.onclose=()=>dialog.remove()
   document.body.append(dialog);dialog.showModal()
 }
 function embed(s){
   const video=parse(read()[s.songs[s.id]])
   if(!video)return ''
   return '<iframe id="youtube" title="YouTube på værtsmobilen" allow="autoplay; encrypted-media; fullscreen" referrerpolicy="strict-origin-when-cross-origin" src="https://www.youtube-nocookie.com/embed/'+video.id+'?autoplay=1&amp;playsinline=1&amp;start='+video.start+'"></iframe><p class="playNote">Tryk på ▶ i videoen, hvis den ikke starter.</p>'
 }
 return {setup,embed,count}
})()
