const test=require('node:test'), assert=require('node:assert/strict')
const {once}=require('node:events'),{io}=require('socket.io-client')
test('Seks hold spiller alle felter',{timeout:15000},async t=>{
 const server=require('./server')('test-key-123')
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
 const wait=()=>Promise.all(clients.map(s=>once(s,'state')))
 for(let i=0;i<6;i++){
   const s=await connect(),update=wait()
   const r=await s.emitWithAck('join',{room:h.g.room,name:'Hold'+i,avatar:h.g.avatars[i]})
   assert.ok(r.token);await update;players.push(s)
 }
 async function act(s,action,value){
   const update=wait()
   s.emit('act',{action,value,rev:s.g.rev})
   await update
 }
 const [a,b]=players
 await act(h,'turn',a.g.me)
 await act(a,'pick',0)
 assert.ok(h.g.answer);assert.equal(tv.g.answer,undefined)
 const race=wait()
 for(const s of players)s.emit('act',{action:'buzz',rev:s.g.rev})
 await race
 await new Promise(r=>setTimeout(r,80))
 assert.ok(players.every(s=>s.g.buzz===h.g.buzz&&s.g.phase==='judge'))
 const first=players.find(s=>s.g.me===h.g.buzz)
 await act(h,'no')
 assert.equal(h.g.teams.find(t=>t.id===first.g.me).score,-100)
 const rejected=once(first,'state')
 first.emit('act',{action:'buzz',rev:first.g.rev});await rejected
 assert.equal(first.g.phase,'open')
 for(const s of players.filter(s=>s!==first)){await act(s,'buzz');await act(h,'no')}
 assert.equal(tv.g.phase,'reveal');assert.ok(tv.g.answer)
 await act(h,'turn',a.g.me)
 for(let i=1;i<25;i++){
   await act(i===1?a:b,'pick',i)
   await act(b,'buzz');await act(h,'yes')
   assert.equal(h.g.turn,b.g.me)
   await act(h,'next')
 }
 assert.equal(tv.g.phase,'end');assert.equal(tv.g.teams[1].score,7300)
 await act(h,'reset');assert.equal(tv.g.teams.length,0)
})
