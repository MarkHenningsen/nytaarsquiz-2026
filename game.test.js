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
 await act(h,'turn',a.g.me)
 async function deny(s,action,value){
   const rev=s.g.rev
   const response=once(s,'state')
   s.emit('act',{action,value,rev})
   await response
   assert.equal(s.g.rev,rev)
 }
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
