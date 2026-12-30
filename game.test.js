const test=require('node:test'), assert=require('node:assert/strict')
const {once}=require('node:events'),{io}=require('socket.io-client')
test('Seks hold spiller alle felter',{timeout:15000},async t=>{
 let clock
 const server=require('./server')('test-key-123',null,()=>clock??Date.now())
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const url='http://127.0.0.1:'+server.address().port
 const clients=[]
 t.after(()=>{clients.forEach(s=>s.close());server.close()})
 async function connect(auth={}){
  const s=io(url,{auth,transports:['websocket']})
  clients.push(s)
  s.on('state',g=>s.g=g)
  await once(s,'state')
  return s
 }
 const h=await connect({key:'test-key-123'}),tv=await connect()
 const players=[]
 const jpeg=require('jpeg-js')
 const pixels=Buffer.alloc(256*256*4)
 for(let y=0;y<256;y++)for(let x=0;x<256;x++){
   const k=(y*256+x)*4
   pixels[k]=x; pixels[k+1]=y; pixels[k+2]=128; pixels[k+3]=255
 }
 const photo=jpeg.encode({width:256,height:256,data:pixels},82).data.toString('base64')
 const wait=()=>Promise.all(clients.map(s=>once(s,'state')))
 for(let i=0;i<6;i++){
   const s=await connect(),update=wait()
   const r=await s.emitWithAck('join',{room:h.g.room,name:'Hold'+i,avatar:h.g.avatars[i],...(i%2===0?{photo}:{})})
   assert.ok(r.token);await update;players.push(s)
 }
 for(let i=0;i<6;i++){
   const team=tv.g.teams.find(t=>t.id===players[i].g.me)
   if(i%2!==0){assert.equal(team.photo,false);continue}
   assert.equal(team.photo,true)
   const image=await fetch(url+'/photo/'+team.id)
   assert.equal(image.headers.get('content-type'),'image/jpeg')
   const decoded=jpeg.decode(Buffer.from(await image.arrayBuffer()))
   assert.equal(decoded.width,256);assert.equal(decoded.height,256)
 }
 async function act(s,action,value){
   const update=wait()
   s.emit('act',{action,value,rev:s.g.rev})
   await update
 }
 const [a,b]=players
 await deny(a,'bonusdirect')
 await act(h,'bonusdirect')
 assert.equal(h.g.phase,'preview');assert.deepEqual(tv.g.bonus.mainWinners,[])
 assert.equal(tv.g.phase,'bonus-ready');assert.equal(tv.g.question,undefined)
 await act(h,'undo');assert.equal(tv.g.phase,'lobby')
 await act(h,'turn',a.g.me)
 await deny(h,'bonusdirect')
 async function deny(s,action,value){
   const rev=s.g.rev
   const response=once(s,'state')
   s.emit('act',{action,value,rev})
   await response
   assert.equal(s.g.rev,rev)
 }
 await deny(h,'bonusstart')
 await deny(a,'pick',0)
 await deny(tv,'pick',0)
 await act(h,'pick',0)
 assert.equal(h.g.phase,'preview')
 assert.equal(h.g.songs.length,5)
 for(const c of [tv,...players])assert.equal(c.g.songs,undefined)
 assert.ok(h.g.question&&h.g.answer)
 assert.equal(h.g.since,undefined)
 for(const client of [tv,...players]){
   assert.equal(client.g.phase,'board')
   assert.equal(client.g.id,null)
   for(const k of ['answer','question','since','media'])assert.equal(client.g[k],undefined)
 }
 await deny(a,'accept')
 await deny(a,'buzz')
 await deny(a,'cancel')
 await act(h,'cancel')
 assert.deepEqual(h.g.used,[])
 await act(h,'pick',0)
 const start=Date.now()
 await act(h,'accept')
 assert.ok(tv.g.since>=start&&tv.g.question)
 await deny(h,'accept')
 assert.ok(h.g.answer);assert.equal(tv.g.answer,undefined)
 assert.equal(h.g.durationMs,139860)
 clock=h.g.since+139860
 await deny(a,'buzz')
 assert.equal(h.g.phase,'open')
 clock-=1
 const race=wait()
 for(const s of players)s.emit('act',{action:'buzz',rev:s.g.rev})
 await race
 await new Promise(r=>setTimeout(r,80))
 assert.ok(players.every(s=>s.g.buzz===h.g.buzz&&s.g.phase==='judge'))
 const first=players.find(s=>s.g.me===h.g.buzz)
 clock+=6000
 await act(h,'no')
 assert.equal(a.g.serverNow-a.g.since,139859)
 assert.equal(h.g.teams.find(t=>t.id===first.g.me).score,-100)
 const rejected=once(first,'state')
 first.emit('act',{action:'buzz',rev:first.g.rev});await rejected
 assert.equal(first.g.phase,'open')
 for(const s of players.filter(s=>s!==first)){await act(s,'buzz');await act(h,'no')}
 assert.equal(tv.g.phase,'reveal');assert.ok(tv.g.answer)
 await act(h,'turn',a.g.me)
 clock=Date.now()
 for(let i=1;i<25;i++){
   await act(h,'pick',i);await act(h,'accept')
   if(i===10){
     assert.equal(a.g.durationMs,20000)
     clock=a.g.since+20000
     await deny(a,'buzz')
     assert.equal(a.g.phase,'open')
     assert.equal(a.g.buzz,null)
   }
   if(i>=5&&i<=9){
     assert.equal(tv.g.priceGame,true)
     assert.ok(tv.g.photoAlt)
     if(i===8){assert.equal(h.g.answer,19);assert.match(tv.g.question,/Anders And EKSTRA/)}
     assert.match(tv.g.media,/^lot-[0-4]\.jpg$/)
     const img=await fetch(url+"/"+tv.g.media)
     assert.equal(img.headers.get("content-type"),"image/jpeg")
     assert.ok((await img.arrayBuffer()).byteLength>10000)
     assert.equal(tv.g.answer,undefined)
     const price=h.g.answer
     assert.ok(Number.isInteger(price))
     if(i===5){
       await deny(a,'buzz');await deny(a,'bid',-1)
       assert.equal(h.g.bidCount,0)
       const rev=h.g.rev
       const done=Promise.all(clients.map(client=>new Promise(resolve=>{
         const check=g=>{if(g.bidCount===2){client.off('state',check);resolve()}}
         client.on('state',check)
       })))
       a.emit('act',{action:'bid',value:price-10,rev})
       b.emit('act',{action:'bid',value:price+10,rev})
       await done
       assert.deepEqual(h.g.bids,{[a.g.me]:price-10,[b.g.me]:price+10})
       for(const client of [tv,...players])assert.equal(client.g.bids,undefined)
       await act(h,'settle')
       assert.equal(tv.g.winners.length,2)
       assert.equal(tv.g.turn,null)
       await act(h,'turn',b.g.me);continue
     }
     await act(b,'bid',price+1)
     assert.equal(b.g.myBid,price+1)
     assert.equal(a.g.myBid,undefined);assert.equal(tv.g.bids,undefined)
     await deny(b,'bid',price)
     assert.equal(b.g.myBid,price+1)
     await act(a,'bid',price-5)
     await act(h,'settle')
     assert.equal(tv.g.bids[b.g.me],price+1)
   }else{
     if(i===10)clock-=1 // boundary immediately before the cutoff
     await act(b,'buzz');await act(h,'yes')
   }
   assert.equal(h.g.turn,b.g.me)
   await act(h,'next')
 }
 assert.equal(tv.g.phase,'end');assert.equal(tv.g.teams[1].score,7300)
 const originalScores=tv.g.teams.map(t=>t.score)
 await deny(a,'bonuslater')
 await act(h,'bonuslater')
 assert.equal(tv.g.later,true)
 const later=await connect({key:'test-key-123'})
 assert.equal(later.g.later,true)
 assert.deepEqual(later.g.teams.map(t=>t.score),originalScores)
 await deny(a,'bonusstart')
 await act(h,'bonusstart')
 assert.equal(h.g.phase,'preview');assert.equal(tv.g.phase,'bonus-ready')
 assert.equal(tv.g.question,undefined);assert.equal(tv.g.answer,undefined)
 assert.equal(h.g.id,25);assert.equal(h.g.durationMs,48000);assert.equal(h.g.track,5);assert.equal(h.g.startMs,0)
 assert.ok(tv.g.teams.every(t=>t.score===0))
 assert.deepEqual(tv.g.bonus.mainWinners,['Hold1'])
 await deny(a,'accept');await deny(h,'pick',25);await deny(h,'cancel')
 await act(h,'undo');assert.deepEqual(tv.g.teams.map(t=>t.score),originalScores)
 assert.equal(tv.g.bonus,undefined);assert.equal(tv.g.phase,'end')
 await act(h,'bonusstart');await act(h,'accept')
 clock=h.g.since+h.g.durationMs
 await deny(a,'buzz')
 clock--
 await act(a,'buzz');await act(h,'no')
 assert.equal(a.g.teams[0].score,-100)
 await deny(a,'buzz')
 await act(b,'buzz');await act(h,'yes')
 assert.equal(tv.g.bonus.completed,1);assert.equal(tv.g.used.length,25)
 assert.equal(b.g.teams[1].score,100)
 await act(h,'next');assert.equal(tv.g.phase,'bonus-ready')
 assert.equal(h.g.id,26);assert.equal(tv.g.media,undefined)
 await act(h,'accept')
 assert.equal(tv.g.priceGame,true)
 assert.match(tv.g.media,/^bonus-lot-/)
 await act(a,'bid',h.g.answer-5);await act(b,'bid',h.g.answer+5)
 assert.equal(a.g.myBid,h.g.answer-5)
 await act(h,'settle')
 assert.equal(tv.g.winners.length,2)
 assert.equal(tv.g.teams[0].score,0);assert.equal(tv.g.teams[1].score,200)
 await act(h,'undo');assert.equal(tv.g.bonus.completed,1)
 await act(h,'settle');await act(h,'next')
 await act(h,'bonusfinish')
 assert.equal(tv.g.phase,'end');assert.equal(tv.g.bonus.completed,2)
 assert.deepEqual(tv.g.bonus.mainWinners,['Hold1'])
 await deny(h,'bonusstart')
 await act(h,'undo')
 const bonusBank=require('./bonus.json')
 assert.equal(bonusBank.length,20)
 assert.equal(bonusBank.filter(q=>Number.isInteger(q.answer)&&q.media).length,8)
 assert.deepEqual(bonusBank.filter(q=>q.category==='Musik').map(q=>q.track).sort(),[5,6,7,8,9])
 const media=bonusBank.filter(q=>q.media)
 for(const q of media){
   const img=await fetch(url+'/'+q.media)
   assert.equal(img.status,200);assert.equal(img.headers.get('content-type'),'image/jpeg')
 }
 for(let i=2;i<bonusBank.length;i++){
   assert.equal(h.g.id,25+i);assert.equal(tv.g.phase,'bonus-ready')
   assert.equal(tv.g.question,undefined);assert.equal(tv.g.answer,undefined)
   await act(h,'accept');assert.equal(tv.g.question,bonusBank[i].question);assert.equal(tv.g.points,100)
   if(bonusBank[i].category==='Musik'){
     assert.equal(tv.g.track,bonusBank[i].track)
     assert.equal(tv.g.startMs,bonusBank[i].startMs)
     assert.equal(tv.g.durationMs,[48000,60000,32000,36000,60000][tv.g.track-5])
     assert.equal(tv.g.answer,undefined)
   }
   if(tv.g.priceGame){
     await act(b,'bid',h.g.answer);await act(h,'settle')
   }else{
     await act(h,'pause');await deny(b,'buzz');await act(h,'resume')
     await act(b,'buzz');await act(h,'yes')
   }
   assert.equal(tv.g.bonus.completed,i+1)
   await act(h,'next')
 }
 assert.equal(tv.g.phase,'end')
 assert.equal(tv.g.bonus.completed,bonusBank.length)
 assert.deepEqual(tv.g.bonus.mainWinners,['Hold1'])
 assert.equal(tv.g.teams[1].score,100*bonusBank.length)
 assert.equal(tv.g.used.length,25)
 await act(h,'reset');assert.equal(tv.g.teams.length,0)
})

test('Pause, forbindelse, fortryd, statistik og manuelle point',{timeout:12000},async t=>{
 let clock=10000
 const server=require('./server')('test-key-123',null,()=>clock)
 server.listen(0,'127.0.0.1')
 await once(server,'listening')
 const clients=[]
 t.after(()=>{clients.forEach(c=>c.close());server.close()})
 async function connect(auth={}){
   const c=io('http://127.0.0.1:'+server.address().port,{auth,transports:['websocket']})
   clients.push(c)
   c.on('state',s=>c.g=s)
   await once(c,'state')
   return c
 }
 const h=await connect({key:'test-key-123'}),tv=await connect()
 const wait=()=>Promise.all(clients.filter(c=>c.connected).map(c=>once(c,'state')))
 async function join(name){
   const c=await connect(),update=wait()
   const r=await c.emitWithAck('join',{room:h.g.room,name,avatar:h.g.avatars[0]})
   c.auth.token=r.token
   await update;return c
 }
 const a=await join('A'),b=await join('B')
 const off=once(h,'presence');b.disconnect()
 assert.deepEqual((await off)[0],[a.g.me])
 const on=once(h,'presence');b.connect()
 assert.equal((await on)[0].length,2)
 async function act(c,action,value,deny=false){
   const rev=c.g.rev,done=deny?once(c,'state'):wait()
   c.emit('act',{action,value,rev})
   await done
   if(deny)assert.equal(c.g.rev,rev)
   assert.equal(tv.g.undo,undefined)
   assert.equal(tv.g.undoLabel,undefined)
 }
 await act(h,'turn',a.g.me);await act(h,'pick',0);await act(h,'accept')
 clock+=3000
 await act(h,'pause')
 assert.equal(a.g.phase,'paused')
 await act(b,'buzz',null,true)
 await act(b,'resume',null,true)
 clock+=60000
 await act(h,'resume')
 assert.equal(a.g.serverNow-a.g.since,3000)
 await act(a,'buzz')
 await act(h,'no')
 assert.equal(a.g.teams[0].score,-100)
 await act(h,'undo')
 assert.equal(a.g.phase,'judge')
 assert.equal(a.g.teams[0].score,0)
 await act(h,'yes')
 await act(h,'undo')
 assert.equal(a.g.used.length,0)
 await act(h,'yes')
 await act(h,'next')
 await act(a,'adjust',{id:b.g.me,amount:500},true)
 await act(h,'adjust',{id:b.g.me,amount:500})
 assert.equal(tv.g.teams[1].score,500)
 await act(h,'undo')
 assert.equal(tv.g.teams[1].score,0)
 await act(h,'pick',5);await act(h,'accept')
 await act(a,'bid',175);await act(h,'pause')
 await act(b,'bid',174,true)
 await act(h,'resume')
 assert.equal(a.g.myBid,175)
 await act(b,'bid',174)
 await act(h,'settle')
 await act(h,'undo')
 assert.equal(h.g.bidCount,2)
 assert.equal(tv.g.bids,undefined)
 await act(h,'settle');await act(h,'next')
 for(let i=0;i<25;i++){
   if(i===0||i===5)continue
   await act(h,'pick',i);await act(h,'accept')
   await act(h,h.g.priceGame?'settle':'skip')
   if(h.g.used.length<25)await act(h,'turn',a.g.me)
 }
 await act(h,'next')
 assert.deepEqual(tv.g.stats[a.g.me],{correct:1,gap:0,fastest:3000})
 assert.equal(tv.g.stats[b.g.me].gap,1)
 assert.equal(tv.g.teams[0].score,200)
})

test('Lynquizvisninger for vært, TV og hold',()=>{
 const vm=require('node:vm'),fs=require('node:fs')
 const bonusBank=require('./bonus.json')
 const teams=[{id:'a',name:'Hold A',score:0,avatar:'🦊'},{id:'b',name:'Hold B',score:0,avatar:'🦁'}]
 const common={teams,used:Array.from({length:25},(_,i)=>i),categories:['Musik','Pristjek','Året der gik','Film & tv','Helt skævt'],rev:'r',room:'123456',out:[],songs:[],bonusTotal:bonusBank.length,stats:{},turn:null,buzz:null}
 function render(route,state){
   const main={innerHTML:'',addEventListener(){},querySelector(){return null}}
   const indicator={textContent:''}
   const document={querySelector(q){return q==='main'?main:q==='#status'?indicator:null},querySelectorAll(){return []},body:{className:'',classList:{toggle(){}},dataset:{}},addEventListener(){},hidden:true,fonts:{ready:{then(){}}}}
   const context=vm.createContext({document,location:{pathname:route},sessionStorage:{},localStorage:{},navigator:{},window:{addEventListener(){}},io:()=>({on(){}}),setInterval(){},music:{stop(){}},tvMusic:{init(){},cue(){},beep(){}},portrait:t=>'[foto]',console})
   vm.runInContext(fs.readFileSync('public/show.js','utf8')+'\n'+fs.readFileSync('public/app.js','utf8'),context)
   context.data={...common,...state,host:route==='/host',me:route==='/join'?'a':undefined}
   vm.runInContext('draw(data)',context)
   if(state.bonus)assert.doesNotMatch(indicator.textContent,/Lynquiz|\d+ *\/ *\d+/)
   return main.innerHTML
 }
 assert.match(render('/host',{phase:'lobby'}),/data-act="bonusdirect"/)
 assert.doesNotMatch(render('/display',{phase:'lobby'}),/bonusdirect/)
 assert.match(render('/host',{phase:'end'}),/data-act="bonuslater"/)
 assert.match(render('/host',{phase:'end',later:true}),/Gå direkte til lynquiz/)
 assert.match(render('/host',{phase:'end'}),/data-act="bonusstart"/)
 assert.doesNotMatch(render('/display',{phase:'end'}),/data-act="bonusstart"/)
 const bonus={completed:0,total:bonusBank.length,mainWinners:['Hold B']}
 assert.match(render('/display',{phase:'bonus-ready',bonus}),/Ekstra <em>runde/)
 const q={question:bonusBank[0].question,answer:bonusBank[0].answer,bonus,category:'Musik',id:25,points:100,durationMs:48000,track:5,startMs:0}
 const preview=render('/host',{...q,phase:'preview'})
 assert.match(preview,/Acceptér · Start sangen/)
 assert.match(preview,/data-act="bonusfinish"/)
 assert.doesNotMatch(preview,/data-act="cancel"/)
 const open=render('/join',{...q,answer:undefined,phase:'open'})
 assert.match(open,/data-act="buzz"/)
 assert.doesNotMatch(open,/Shakira|Hips Don’t Lie|class="grid"/)
 const tvOpen=render('/display',{...q,answer:undefined,phase:'open'})
 assert.match(tvOpen,/tvPlayback/)
 assert.match(tvOpen,/Lynquiz · 1 \/ 20/)
 assert.doesNotMatch(tvOpen,/Shakira|Hips Don’t Lie/)
 const price=render('/host',{...q,phase:'open',priceGame:true,question:'Hvad kostede den?',answer:130,bidCount:0,bids:{},photoAlt:'Hånd',media:'bonus-lot-1.jpg'})
 assert.match(price,/bonus-lot-1.jpg/)
 assert.match(price,/Luk bud og vis pris/)
 const reveal=render('/host',{...q,bonus:{...bonus,completed:1},phase:'reveal',turn:'a'})
 assert.match(reveal,/Næste spørgsmål/)
 assert.doesNotMatch(reveal,/Til brættet/)
 const end=render('/display',{phase:'end',bonus:{...bonus,completed:bonusBank.length}})
 assert.match(end,/Lynquizzens/)
 assert.match(end,/Hovedspillets vinder · Hold B/)
})

test('Generalprøven går fra hovedfinale til lynfinale uden liveforbindelse',()=>{
 const vm=require('node:vm'),fs=require('node:fs')
 const html=fs.readFileSync('public/prove.html','utf8')
 const frame=fs.readFileSync('public/prove-tv.html','utf8')
 assert.doesNotMatch(frame,/socket\.io\.js/)
 let tv,host,buzz
 const sandbox=vm.createContext({
   document:{querySelector:q=>({contentWindow:{present:s=>{if(q==='#tv')tv=s;else host=s}}})},
   ResizeObserver:class{observe(){}},window:{addEventListener(){}},
   setTimeout:fn=>{buzz=fn},clearTimeout(){}
 })
 vm.runInContext(html.split('<script>')[1].split('</script>')[0],sandbox)
 const act=sandbox.demoAct
 sandbox.restart()
 assert.equal(tv.phase,'end');assert.equal(tv.bonus,undefined)
 act('bonuslater');assert.equal(tv.later,true)
 act('bonusstart');assert.equal(tv.question,undefined);assert.equal(host.phase,'preview')
 act('accept');assert.equal(tv.track,5);assert.equal(tv.answer,undefined)
 buzz();act('no');buzz();act('yes');act('next')
 act('accept');assert.equal(tv.bids,undefined);assert.equal(host.answer,50)
 act('settle');assert.equal(tv.winners.length,2)
 act('next');act('accept');buzz();act('yes');act('next')
 assert.equal(tv.phase,'end');assert.equal(tv.bonus.completed,3)
 sandbox.restart(true);act('bonusdirect');assert.equal(tv.bonus.mainWinners.length,0)
})
