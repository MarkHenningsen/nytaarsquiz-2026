const main=document.querySelector('main'),indicator=document.querySelector('#status')
const route=location.pathname.replace(/\/$/,'')
const demo=route==='/prove-tv.html'
const host=route==='/host'||(demo&&location.search==='?host'), tv=route==='/display'||(demo&&!host), player=route==='/join'
document.body.className=tv?'tv':'mobile'
const socket=io({auth:{key:host&&!demo?sessionStorage.hostKey:null,token:player?localStorage.token:null}})
let state,clip,openedAt
if(tv)tvMusic.init()
if(host)socket.on('presence',show.presence)
function send(action,value){
 if(action==='buzz'&&remaining()<=0){tick();return}
 if(socket.connected)socket.emit('act',{action,value,rev:state.rev})
}
function button(label,act,value='',style='',off=false){
 return '<button class="'+style+'" data-act="'+act+'" data-value="'+value+'" '+(off?'disabled':'')+'>'+label+'</button>'
}
main.onclick=e=>{
 const b=e.target.closest('[data-act]')
 if(!b)return
 const {act,value}=b.dataset
 if(act==='points'){show.adjust(state);return}
 if(act==='undo'&&!confirm('Fortryd '+state.undoLabel+'?'))return
 if(act==='music'){music.setup(state);return}
 if(act==='settle'&&state.bidCount<state.teams.length&&!confirm('Ikke alle har budt. Luk alligevel?'))return
 if(act==='remove'&&!confirm('Fjern holdet fra lobbyen?'))return
 if(!demo&&act==='bonusdirect'&&!confirm('Start lynquiz med de '+state.teams.length+' tilmeldte hold? Tilmeldingen lukker, og I springer spillebrættet over.'))return
 if(act==='bonusfinish'&&!confirm('Afslut lynquizzen og kår vinderen nu?'))return
 if(act==='reset'&&!confirm('Slet alle hold og point og start forfra?'))return
 if(act==='buzz'&&e.detail)return
 send(act,act==='pick'?Number(value):value)
}
main.onpointerdown=e=>{
 if(e.target.matches('.buzz:enabled'))send('buzz')
}
function form(s){
 if(main.querySelector('form'))return
 main.innerHTML=host?'<h1>Quizmaster</h1><form><label>Værtskode<input type="password" name="key" required></label><button>Log ind</button><p>'+(sessionStorage.hostKey?'Forkert kode':'')+'</p></form>':
 '<h1>Opret hold</h1><form><label>Spilkode<input required name="room" inputmode="numeric" maxlength="6"></label><label>Holdnavn<input name="name" required maxlength="20" placeholder="Fx De skarpe"></label>'+photoFields+'<div class="avatars">'+s.avatars.map((a,i)=>'<label><input type="radio" name="avatar" value="'+a+'" '+(!i?'checked':'')+'><span>'+badge(a)+'</span></label>').join('')+'</div><button type="submit">Vi er klar →</button><p role="alert"></p></form>'
 const f=main.querySelector('form')
 const photo=player?setupPhoto(f):null
 if(player)f.elements.room.value=new URLSearchParams(location.search).get('room')||''
 f.onsubmit=e=>{
   e.preventDefault()
   const data=Object.fromEntries(new FormData(f))
   if(host){sessionStorage.hostKey=data.key;location.reload();return}
   if(photo.busy)return
   if(photo.active){data.avatar=s.avatars[0];data.photo=photo.encode()}
   socket.emit('join',data,r=>{
     if(r.error)f.querySelector('[role=alert]').textContent=r.error
     else localStorage.token=socket.auth.token=r.token
   })
 }
}
function board(s,active){
 return '<div class="grid">'+s.categories.map((cat,i)=>'<section><strong>'+icon(i)+cat+'</strong>'+[0,1,2,3,4].map(j=>{
   const id=i*5+j, used=s.used.includes(id)
   return button(used?'✦':(j+1)*100,'pick',id,used?'used':'tile',used||!active)
 }).join('')+'</section>').join('')+'</div>'
}
const kroner=n=>n.toLocaleString('da-DK')+' kr.'
function standings(s){
 const distance=t=>Math.abs((s.bids[t.id]??Infinity)-s.answer)
 const rows=[...s.teams].sort((a,b)=>distance(a)-distance(b))
 return '<div class="offers" aria-live="polite"><div><span>Hold</span><span>Bud</span><span>Fra pris</span></div>'+rows.map(t=>{
   const d=distance(t),sent=Number.isFinite(d)
   return '<div class="'+(sent&&d===distance(rows[0])?'closest':'')+'"><span>'+t.name+'</span><span>'+(sent?kroner(s.bids[t.id]):'Venter')+'</span><span>'+(sent?kroner(d):'—')+'</span></div>'
 }).join('')+'</div>'
}
function pricePanel(s,points){
 const count=s.bidCount+' af '+s.teams.length+' bud'
 if(s.phase==='preview')return '<p>DBA · Alle byder i hele kroner. Tættest på vinder.</p>'
 if(s.phase==='open'){
   let panel='<div class="live"><span id="count">'+count+'</span> · <b id="timer"></b></div><div class="track"><div></div></div>'
   if(player){
     if(s.myBid!==undefined)return panel+'<h2>Bud låst · '+kroner(s.myBid)+'</h2><p>Vent på afsløringen</p>'
     return panel+'<form id="bid"><label>Jeres bud i hele kroner<input name="price" type="text" inputmode="numeric" pattern="[0-9]{1,8}" maxlength="8" placeholder="0" required></label><button>Lås bud</button></form>'
   }
   return panel+(host?standings(s)+button('Luk bud og vis pris','settle'):'<p>Byd på mobilen · Tættest på vinder</p>')
 }
 if(s.phase!=='reveal')return ''
 const rows=[...s.teams].sort((a,b)=>Math.abs((s.bids[a.id]??Infinity)-s.answer)-Math.abs((s.bids[b.id]??Infinity)-s.answer))
 return '<div class="bidlist">'+rows.map(t=>{
   const win=s.winners.includes(t.id)
   const gap=s.bids[t.id]===undefined?'':' · '+kroner(Math.abs(s.bids[t.id]-s.answer))+' fra'
   return '<div class="'+(win?'won':'')+'">'+t.name+'<b>'+(s.bids[t.id]===undefined?'Intet bud':kroner(s.bids[t.id])+gap)+'</b>'+(win?' +'+points+' point':'')+'</div>'
 }).join('')+'</div>'
}
function draw(s){
 const old=state;show.remember(old,s);state=s
 music.stop()
 if(clip)clip.pause()
 document.querySelector('#clip')?.pause()
 document.body.dataset.phase=s.phase
 document.body.classList.toggle('bonus',!!s.bonus)
 indicator.textContent=(host?'Quizmaster':tv?'Nytårsquiz 2026':player?'Hold':'Nytårsquiz')+(s.bonus?'   ·   Lynquiz '+s.bonus.completed+' / '+s.bonus.total:s.phase==='lobby'?'':'   ·   '+s.used.length+' / 25')
 if(!host&&!tv&&!player){
   main.innerHTML='<small>Nytårsquizzen 2026</small><h1>Året der gik</h1><a class="btn" href="/join">Spil med →</a><a class="btn alt" href="/display">Vis på TV</a><a class="btn alt" href="/host">Quizmaster</a>';return
 }
 if(host&&!s.host||player&&!s.me)return form(s)
 if(tv&&old&&old.phase!=='paused'&&s.phase!=='paused'&&old.rev!==s.rev){
   if(s.phase==='judge'&&old.phase==='open')tvMusic.beep()
   if(['right','wrong'].includes(s.effect))tvMusic.cue(s.effect)
 }
 const teams=s.teams,p=s.phase,team=id=>teams.find(t=>t.id===id)
 const title=t=>portrait(t)+' '+t.name
 const name=id=>team(id)?title(team(id)):''
 const order=[...teams].sort((a,b)=>b.score-a.score)
 const scores='<footer>'+order.map(t=>'<article data-team="'+t.id+'" class="'+(t.id===(s.buzz||s.turn)?'lit':'')+'">'+portrait(t)+'<span>'+t.name+(host?'<span class="connection"></span>':'')+'</span>'+(p==='lobby'?'':'<b>'+t.score+'</b>')+'</article>').join('')+'</footer>'
 const choose=()=>'<h3>Hvem vælger næste felt?</h3>'+teams.map(t=>button(title(t),'turn',t.id,'alt')).join('')
 let body=player?'<small class="me">'+name(s.me)+' · '+team(s.me).score+' point</small>':''
 if(p==='paused'){
   body+='<small>Heimdalsdysten</small><h1>Pause</h1><p>Spillet fortsætter, når værten er klar.</p>'
 }else if(p==='lobby'){
   if(tv&&demo)body+='<div class="bonus-intro"><small>Prøvelobby</small><h1>Tre hold <em>klar</em></h1><p>Værten kan starte lynquizzen direkte</p></div>'
   if(tv&&!demo)body+='<div class="lobby"><div><small>31. december 2026</small><h1>Året <em>der gik</em></h1><p>Scan koden med én mobil pr. hold</p><div class="code">'+s.room.slice(0,3)+' '+s.room.slice(3)+'</div><div class="url">'+location.host+'/join</div></div><div class="qr"><img alt="Scan for at deltage" src="/qr?url='+encodeURIComponent(location.origin)+'&room='+s.room+'"></div></div>'
   if(host&&!demo)body+='<small>Spilkode '+s.room+'</small><h1>Vælg starthold</h1>'+(teams.length<2?'<p>Vent på mindst to hold</p>':'')+teams.map(t=>'<div class="row">'+button(title(t)+' starter','turn',t.id,'',teams.length<2)+button('Fjern','remove',t.id,'alt')+'</div>').join('')
   if(host)body+='<div class="bonus-launch"><h2>Kun lynquiz?</h2><p>'+s.bonusTotal+' spørgsmål uden spillebræt · Mindst to hold</p>'+button('Gå direkte til lynquiz','bonusdirect','','alt',teams.length<2)+'</div>'
   if(player)body+='<h1>I er med!</h1>Vent på quizmasteren'
   body+='<p>'+teams.length+' af 6 hold tilmeldt</p>'
 }else if(p==='board'){
   const turn=host?'Vælg et felt':player&&s.me===s.turn?'Fortæl værten jeres valg':name(s.turn)+' <em>har turen</em>'
   body+='<h2 class="turn">'+turn+'</h2>'+board(s,host)
   if(host)body+='<details><summary>Skift tur</summary>'+choose()+'</details>'
 }else if(p==='bonus-ready'){
   body+='<div class="bonus-intro"><small>Lynquiz · '+(s.bonus.completed+1)+' / '+s.bonus.total+'</small><h1>'+(s.bonus.completed?'Klar til <em>næste?</em>':'Ekstra <em>runde!</em>')+'</h1><p>'+(s.bonus.completed?'Venter på næste spørgsmål':'Samme hold · Nye spørgsmål · Nye point')+'</p></div>'
 }else if(p==='end'){
   body=show.finale(s,order,title)
   if(host&&!s.bonus){
     const intro=s.later?'Klar til lynquiz?':'Mere quiz?'
     const note=s.later?'Holdene er gemt i dette spil. Du kan lukke siden og åbne den igen senere. Undgå at nulstille spillet.':s.bonusTotal+' blandede spørgsmål. Alle starter på 0. Hovedspillets vinder står fast.'
     body='<div class="bonus-launch"><h2>'+intro+'</h2><p>'+note+'</p>'+button(s.later?'Gå direkte til lynquiz':'Start lynquiz','bonusstart')+(s.later?'':button('Spil senere','bonuslater','','alt'))+'</div>'+body
   }
   if(s.later&&!host)body+='<p class="main-winner">Vi holder pause inden lynquizzen</p>'
 }else{
   const points=s.points??(s.id%5+1)*100
   const category=s.category??s.categories[Math.floor(s.id/5)]
   body+='<small class="category">'+(s.bonus?'Lynquiz · '+(p==='reveal'?s.bonus.completed:s.bonus.completed+1)+' / '+s.bonus.total+' · ':'')+category+' · '+points+' point</small>'
   const [heading,...details]=s.question.split('\n')
   body+='<h2 class="question">'+heading+'</h2>'
   if(details.length&&p!=='reveal')body+='<div class="adcopy">'+details.join('<br>')+'</div>'
   if(s.priceGame&&s.photoAlt&&p!=="reveal")body+='<figure class="lot original"><img src="/'+encodeURIComponent(s.media)+'" alt="'+s.photoAlt+'"></figure>'
   else if(s.priceGame&&s.media&&p!=='reveal')body+='<figure class="lot"><img src="/'+encodeURIComponent(s.media)+'" alt="Illustration af varen"><figcaption>AI-illustration</figcaption></figure>'
   else if(s.media==='film-300.jpg'&&p!=='reveal')body+='<figure class="question-portrait"><img src="/film-300.jpg" alt="Skuespilleren i rollen som Ryland Grace"><figcaption>Foto © Gage Skidmore · <a href="https://creativecommons.org/licenses/by-sa/2.0/" target="_blank" rel="noopener">CC BY-SA 2.0</a></figcaption></figure>'
   else if(s.bonus&&s.media?.endsWith('.jpg')&&p!=='reveal')body+='<figure class="question-portrait"><img src="/'+encodeURIComponent(s.media)+'" alt="'+(s.photoAlt||'Billedspørgsmål')+'"><figcaption>'+(s.credit||'')+'</figcaption></figure>'
   else if(!s.priceGame&&s.media?.endsWith('.jpg')&&(tv||p==='preview'))body+='<img id="media" alt="Billedspørgsmål" src="/'+encodeURIComponent(s.media)+'">'
   const songOpen=p==='open'&&s.track!=null
   if(songOpen&&(tv||host)){
     body+='<div class="record" aria-hidden="true"></div>'
     if(host)body+='<div id="songSound"></div>'
     if(tv)body+='<div id="tvPlayback"></div>'
   }
   if(s.media?.endsWith('.mp3')&&p==='open'){
     if(host)body+=button('Afspil på TV','play')
     if(tv)body+='<audio id="clip" controls src="/'+encodeURIComponent(s.media)+'"></audio>'
   }
   if(s.answer!=null&&!songOpen)body+='<div class="answer"><small>'+(s.priceGame?'DBA · Udbudspris':'Facit')+'</small>'+(s.priceGame?kroner(s.answer):s.answer)+'</div>'
   if(s.priceGame)body+=pricePanel(s,points)
   if(host&&p==='preview'){
     body+='<div class="preview-actions"><p>'+(s.bonus&&s.track!=null?'Lynklip '+(s.track-4)+' starter automatisk på TV’et. ':'')+'Kun du kan se spørgsmålet. '+(s.bonus?'TV’et venter på dig.':'TV’et viser stadig brættet.')+'</p>'+
      button(s.track!=null?'Acceptér · Start sangen':'Acceptér · Start '+s.durationMs/1000+' sek.','accept')+(s.bonus?button('Afslut lynquiz','bonusfinish','','alt'):button('Vælg et andet felt','cancel','','alt'))+'</div>'
   }
   if(p==='open'&&!s.priceGame){
     if(player){
       const locked=s.out.includes(s.me)
       body+='<div class="live"><b id="timer"></b></div><div class="track"><div></div></div>'+button(locked?'Låst':'BUZZ','buzz','','buzz',locked)+'<span id="buzzHelp">'+(locked?'I kan buzze igen ved næste spørgsmål':'Tryk for at svare')+'</span>'
     }else{
       body+='<h2 class="live">'+(s.out.length?name(s.out.at(-1))+' −'+points+' · ':'')+'<span id="buzzStatus">Buzz nu</span> <b id="timer"></b></h2><div class="track"><div></div></div>'
       if(host)body+=button('Luk spørgsmålet og vis facit','skip','','alt')
     }
   }
   if(p==='judge'){
     body+='<h2 class="callout">'+(s.me===s.buzz?'I svarer nu!':name(s.buzz)+' svarer')+'</h2>'
     if(host)body+='<div class="row">'+button('Rigtigt +'+points,'yes','','yes')+button('Forkert −'+points,'no','','no')+'</div>'
   }
   if(p==='reveal'){
     if(s.priceGame)body+='<h2 class="result">'+(s.winners.length>1?'Lige tæt · Alle vindere får fulde point':s.turn?name(s.turn)+' var tættest':'Ingen bud')+'</h2>'
     else body+='<h2 class="result">'+(s.turn?name(s.turn)+' +'+points:'Ingen ramte rigtigt')+'</h2>'
     if(host)body+=s.bonus?button(s.bonus.completed===s.bonus.total?'Kår lynquizvinderen':'Næste spørgsmål →','next')+(s.bonus.completed<s.bonus.total?button('Afslut lynquiz','bonusfinish','','alt'):''):s.used.length===25?button('Kår vinderen','next'):s.turn?button('Til brættet →','next'):choose()
   }
 }
 if(host&&['lobby','board','preview'].includes(p)&&(p!=='preview'||s.songs[s.track]))body+=button('Musik · Vælg lydfiler','music','','alt')
 main.innerHTML=(host?show.tools(s):'')+'<div class="stage">'+body+'</div>'+(!player||p==='end'||p==='lobby'?scores:'')+(host?'<details><summary>Spilindstillinger</summary>'+button('Nulstil spil','reset','','no')+'</details>':'')
 show.after(s)
}
main.addEventListener('submit',e=>{
 if(e.target.id!=='bid')return
 e.preventDefault()
 send('bid',Number(e.target.elements.price.value))
})
function remaining(){
 return state?.phase==='open'?Math.max(0,state.durationMs-(performance.now()-openedAt)):0
}
function tick(){
 const timer=document.querySelector('#timer')
 if(timer&&!timer.dataset.closed){
   const seconds=remaining()/1000
   const whole=Math.ceil(seconds)
   if(tv&&!state.priceGame&&whole<=5&&whole>0&&timer.dataset.last!==String(whole))tvMusic.cue('tick')
   timer.dataset.last=String(whole)
   timer.closest('.stage').classList.toggle('urgent',!state.priceGame&&seconds<=5&&seconds>0)
   timer.textContent=state.durationMs>20000?Math.floor(whole/60)+':'+String(whole%60).padStart(2,'0'):whole+' s'
   main.querySelector('.track div').style.transform='scaleX('+remaining()/state.durationMs+')'
   if(!seconds&&state.priceGame){timer.textContent='Bud stadig åbne';timer.dataset.closed='1'}
   else if(!seconds){
     timer.dataset.closed='1'
     timer.textContent='Tiden er gået'
     const status=main.querySelector('#buzzStatus')
     if(status)status.textContent=''
     const buzz=main.querySelector('.buzz')
     if(buzz){buzz.disabled=true;buzz.textContent='Låst';main.querySelector('#buzzHelp').textContent=''}
     music.stop()
     if(tv){tvMusic.stop();tvMusic.cue('timeout')}
     document.querySelector('#youtube')?.remove()
     document.querySelector('#clip')?.pause()
   }
 }
}
setInterval(tick,100)
socket.on('state',s=>{
 const previous=state
 main.inert=false

 const reconnect=wasOffline
 wasOffline=false
 if(s.phase==='open')openedAt=performance.now()-Math.max(0,(s.serverNow??Date.now())-s.since)
 if(!reconnect&&previous?.rev===s.rev&&previous.me===s.me&&previous.host===s.host&&previous.myBid===s.myBid){
   // Keep the keyboard and any unfinished amount intact while other teams bid.
   state=s
   const count=main.querySelector('#count')
   if(count)count.textContent=s.bidCount+' af '+s.teams.length+' bud'
   if(host&&s.priceGame&&s.phase==='open')main.querySelector('.offers').outerHTML=standings(s)
   tick();return
 }
 // Keep the board perfectly still while the host previews or cancels.
 if(!reconnect&&!host&&previous?.phase==='board'&&s.phase==='board'&&previous.teams.every((t,i)=>t.score===s.teams[i]?.score)&&previous.turn===s.turn&&previous.room===s.room&&previous.me===s.me){
   state=s
   return
 }
 const before=motion.capture()
 draw(s);tick();fit()
 if(tv)tvMusic.update(s)
 if(host&&s.host&&s.phase==='open'&&remaining()>0&&s.songs[s.track])music.start(s)
 motion.play(previous,s,before)
})
let wasOffline=false,wakeLock,requesting=false,syncing=false
function offline(){
 if(tv)tvMusic.stop()
 music.stop()
 document.querySelector('#youtube')?.remove()
 wasOffline=true
 main.inert=true
 indicator.textContent='Genopretter forbindelsen…'
}
socket.on('disconnect',offline)
socket.on('connect_error',offline)
async function keepAwake(){
 if(demo||!navigator.wakeLock||wakeLock||requesting||document.hidden||!(tv||player||host))return
 requesting=true
 try{
   wakeLock=await navigator.wakeLock.request('screen')
   wakeLock.addEventListener('release',()=>{wakeLock=null},{once:true})
 }catch{/* Battery saving or browser policy can prevent a screen lock. */}
 finally{requesting=false}
}
function resume(){
 if(document.hidden)return
 keepAwake()
 if(!socket.connected){socket.connect();return}
 if(syncing)return
 syncing=true
 const id=socket.id
 socket.timeout(2500).emit('sync',error=>{
   syncing=false
   // A sleeping phone can retain a dead WebSocket until the next heartbeat.
   if(error&&socket.id===id&&!document.hidden)socket.disconnect().connect()
 })
}
window.addEventListener('online',resume)
window.addEventListener('offline',offline)
window.addEventListener('pageshow',e=>{if(e.persisted)resume()})
document.addEventListener('visibilitychange',resume)
document.addEventListener('pointerdown',keepAwake)
keepAwake()

socket.on('play',rev=>{
 if(!tv||rev!==state.rev)return
 clip=document.querySelector('#clip')
 if(clip){
   clip.currentTime=0
   clip.play().catch(()=>indicator.textContent='Tryk på afspil på TV’et')
 }
})

function fit(){
 if(!tv)return
 const stage=main.querySelector('.stage')
 if(!stage)return
 stage.style.fontSize=''
 let size=parseFloat(getComputedStyle(stage).fontSize)
 while(stage.scrollHeight>stage.clientHeight+1&&size>10){
   size-=1
   stage.style.fontSize=size+'px'
 }
}
window.addEventListener('resize',fit)
document.fonts.ready.then(fit)
main.addEventListener('load',fit,true)
