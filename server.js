const express=require('express'), http=require('node:http'), fs=require('node:fs')
const {randomUUID,randomInt}=require('node:crypto')
const bank=require('./questions.json'), qr=require('qrcode')
const categories=Object.keys(bank), mainCards=Object.values(bank).flat()
const bonusBank=require('./bonus.json')
const cards=mainCards.concat(bonusBank.map(q=>[q.question,q.answer,q.media,q.alt]))
const bonusStart=mainCards.length
const pointsFor=id=>id>=bonusStart?100:100*(1+id%5)
if(categories.length!==5 || Object.values(bank).some(c=>c.length!==5)) throw Error('Brug 5 × 5 spørgsmål')
const avatars=Array.from('🦊🐼🦁🐸🐙🐧🦄🐯🐝🐳🦉🐨')
const jpeg=require('jpeg-js')
function thumbnail(base64){
 if(typeof base64!=='string'||base64.length>100000)throw Error()
 const img=jpeg.decode(Buffer.from(base64,'base64'),{maxResolutionInMP:0.1,maxMemoryUsageInMB:12,tolerantDecoding:false})
 if(img.width!==256||img.height!==256)throw Error()
 return jpeg.encode({width:256,height:256,data:img.data},85).data
}
function fresh(){
 return {room:String(randomInt(100000,1000000)),teams:[],rev:randomUUID(),phase:'lobby',used:[],out:[],turn:null,buzz:null,id:null}
}
const musicLengths=[139860,173000,169000,162000,103000,48000,60000,32000,36000,60000]
const trackFor=id=>id<5?id:bonusBank[id-bonusStart]?.track
const startFor=id=>bonusBank[id-bonusStart]?.startMs??0
const duration=id=>trackFor(id)!=null?musicLengths[trackFor(id)]-startFor(id):(id>=bonusStart?15000:20000)
function serve(key,dir,now=Date.now){
 if(!key||key.length<10) throw Error('Vælg HOST_KEY med mindst 10 tegn')
 const file=dir+'/state.json'
 if(dir) fs.mkdirSync(dir,{recursive:true})
 let g=dir&&fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):fresh()
 if(g.phase==='open'&&Number.isInteger(cards[g.id]?.[1]))g.bids??={}
 const app=express(),server=http.createServer(app)
 const io=new (require('socket.io').Server)(server,{maxHttpBufferSize:128*1024})
 app.use(express.static(__dirname+'/public'))
 app.get(['/host','/display','/join'],(_,res)=>res.sendFile(__dirname+'/public/index.html'))
 app.get('/health',(_,res)=>res.send('OK'))
 app.get('/qr',async(req,res)=>{
   const url=new URL(String(req.query.url))
   if(url.host!==req.get('host')||!['http:','https:'].includes(url.protocol)) return res.sendStatus(400)
   res.type('png').send(await qr.toBuffer(url.origin+'/join?room='+g.room,{width:640}))
 })
 const team=id=>g.teams.find(t=>t.id===id)
 // Keep image bytes out of buzzer events and state snapshots.
 const photos=new Map()
 const photoPath=id=>dir+'/'+id+'.jpg'
 function discard(t){
   photos.delete(t.id)
   if(dir&&t.photo)fs.rmSync(photoPath(t.id),{force:true})
 }
 app.get('/photo/:id',(req,res)=>{
   const t=team(req.params.id)
   if(!t?.photo)return res.sendStatus(404)
   const image=dir?(fs.existsSync(photoPath(t.id))&&fs.readFileSync(photoPath(t.id))):photos.get(t.id)
   if(!image)return res.sendStatus(404)
   res.set({'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Cross-Origin-Resource-Policy':'same-origin'}).type('jpg').send(image)
 })
 function presence(){
   const sockets=[...io.sockets.sockets.values()]
   const ids=g.teams.filter(t=>sockets.some(s=>s.data.token===t.token)).map(t=>t.id)
   for(const s of sockets)if(s.data.host)s.emit('presence',ids)
 }
 function snapshot(label,at){
   const {undo,...current}=g
   return {label,at,state:structuredClone(current)}
 }
 function stat(id){
   const round=g.bonus||g
   round.stats??={}
   return round.stats[id]??={correct:0}
 }
 function addScore(id,amount){
   if(g.bonus)g.bonus.scores[id]+=amount
   else team(id).score+=amount
 }
 function prepareBonus(){
   g.phase='preview';g.id=bonusStart+g.bonus.completed
   g.out=[];g.bids={};g.turn=null;g.buzz=null
   delete g.winners;delete g.since;delete g.musicOffset
 }
 function view(s){
   const {teams,bids={},undo,stats,bonus,...state}=g
   if(undo&&s.data.host)state.undoLabel=undo.label
   if(g.phase==='lobby')state.bonusTotal=bonusBank.length
   if(g.phase==='end'){state.stats=(bonus?bonus.stats:stats)||{};state.bonusTotal=bonusBank.length}
   if(bonus){
     const top=Math.max(...teams.map(t=>t.score))
     state.bonus={completed:bonus.completed,total:bonusBank.length,mainWinners:bonus.standalone?[]:teams.filter(t=>t.score===top).map(t=>t.name)}
   }
   if(g.pauseAt!=null){
     state.phase='paused';state.id=null
     delete state.buzz
   }
   // The current selection stays private until a host accepts it.
   if(state.phase==='preview'&&!s.data.host){
     state.phase=bonus?'bonus-ready':'board'
     state.id=null
   }
   if(state.id==null)delete state.winners
   if(state.phase!=='open')delete state.since
   else state.serverNow=now()
   if(state.id!=null){
     state.durationMs=duration(state.id)
     if(trackFor(state.id)!=null){
       state.track=trackFor(state.id)
       state.startMs=startFor(state.id)
     }
     state.points=pointsFor(state.id)
     state.category=state.id>=bonusStart?bonusBank[state.id-bonusStart].category:categories[Math.floor(state.id/5)]
     if(state.id>=bonusStart)state.credit=bonusBank[state.id-bonusStart].credit
   }
   const card=cards[state.id]
   const me=teams.find(t=>t.token===s.data.token)?.id
   if(Number.isInteger(card?.[1])){
     state.priceGame=true
     state.bidCount=Object.keys(bids).length
     if(me)state.myBid=bids[me]
     if(s.data.host||state.phase==='reveal')state.bids=bids
     if(state.phase==='reveal')state.winners??=[]
   }
   if(s.data.host)state.songs=bank.Musik.map(c=>c[1].split(' · ').at(-1))
   s.emit('state',{...state,avatars,categories,me,
    teams:teams.map(({token,...t})=>bonus?{...t,score:bonus.scores[t.id]}:t),question:card?.[0],
    media:card?.[2],photoAlt:card?.[3],answer:s.data.host||g.phase==='reveal'?card?.[1]:undefined,host:!!s.data.host})
 }
 function publish(advance=true){
   // Bids belong to the same round even when submitted simultaneously.
   if(advance)g.rev=randomUUID()
   if(dir){
     fs.writeFileSync(file+'.tmp',JSON.stringify(g),{mode:0o600})
     fs.renameSync(file+'.tmp',file)
   }
   for(const s of io.sockets.sockets.values()) view(s)
 }
 function reveal(winner){
   if(g.bonus)g.bonus.completed++;else g.used.push(g.id); g.turn=winner; g.phase='reveal'; g.buzz=null
 }
 io.on('connection',s=>{
   s.data.token=s.handshake.auth.token
   s.data.host=s.handshake.auth.key===key
   view(s);presence()
   s.on('disconnect',presence)
   s.on('sync',ack=>{
     view(s)
     if(typeof ack==='function')ack()
   })
   s.on('join',(data,cb)=>{
     if(typeof cb!=='function')return
     const name=typeof data?.name==='string'?data.name.trim():''
     if(g.phase!=='lobby'||g.teams.length>=6)return cb({error:'Tilmelding lukket'})
     if(data?.room!==g.room)return cb({error:'Tjek koden på TV’et'})
     if(!name||name.length>20||/[<>\p{C}]/u.test(name)||!avatars.includes(data.avatar))return cb({error:'Vælg navn og figur'})
     if(g.teams.some(t=>t.name.toLowerCase()===name.toLowerCase()||t.token===s.data.token))return cb({error:'Holdet er allerede med'})
     const id=randomUUID(),photo=!!data.photo
     if(photo){
       try{
         const image=thumbnail(data.photo)
         if(dir)fs.writeFileSync(photoPath(id),image,{mode:0o600})
         else photos.set(id,image)
       }catch{return cb({error:'Billedet kunne ikke gemmes. Prøv et andet eller vælg en figur.'})}
     }
     const token=s.data.token=randomUUID()
     g.teams.push({name,avatar:data.avatar,score:0,token,id,photo})
     cb({token});publish();presence()
   })
   s.on('act',msg=>{
     if(!msg||msg.rev!==g.rev)return view(s)
     const {action:a,value:v}=msg, p=g.phase, h=s.data.host
     const me=g.teams.find(t=>t.token===s.data.token)?.id
     const price=cards[g.id]?.[1]
     const at=now()
     if(h&&a==='pause'&&g.pauseAt==null&&!['lobby','end'].includes(p)){
       g.pauseAt=at;return publish()
     }
     if(h&&a==='resume'&&g.pauseAt!=null){
       if(p==='open')g.since+=at-g.pauseAt
       delete g.pauseAt;return publish()
     }
     if(g.pauseAt!=null&&a!=='adjust'&&a!=='undo'&&a!=='reset')return view(s)
     if(h&&a==='undo'&&g.undo){
       const {state:previous,at:stamp}=g.undo
       if(previous.phase==='open')previous.since+=at-stamp
       if(previous.pauseAt!=null)previous.pauseAt+=at-stamp
       g=previous
       g.effect='undo'
       publish();presence();return
     }
     if(h&&a==='adjust'&&p!=='lobby'&&(p!=='open'||g.pauseAt!=null)
        &&team(v?.id)&&Number.isSafeInteger(v.amount)&&v.amount!==0&&Math.abs(v.amount)<=9999){
       g.undo=snapshot('pointrettelse',at)
       addScore(v.id,v.amount)
       g.effect='adjust';return publish()
     }
     if(p==='open'&&Number.isInteger(price)){
       if(a==='bid'&&me&&Number.isSafeInteger(v)&&v>=0&&v<=99999999&&g.bids[me]===undefined){
         g.bids[me]=v
         return publish(false)
       }
       if(h&&a==='settle'){
         g.undo=snapshot('afgørelse af bud',at)
         const entries=Object.entries(g.bids)
         for(const [id,bid] of entries){
           const row=stat(id)
           row.gap=Math.min(row.gap??Infinity,Math.abs(bid-price))
         }
         const closest=Math.min(...entries.map(([,amount])=>Math.abs(amount-price)))
         g.winners=entries.filter(([,amount])=>Math.abs(amount-price)===closest).map(([id])=>id)
         for(const id of g.winners)addScore(id,pointsFor(g.id))
         g.effect=g.winners.length?'right':'skip'
         reveal(g.winners.length===1?g.winners[0]:null)
         return publish()
       }
       if(!h||a!=='reset')return view(s)
     }
     if(h&&a==='play'&&p==='open'&&cards[g.id]?.[2]?.endsWith('.mp3')){
       io.emit('play',g.rev)
       return
     }
     const labels={turn:'valg af hold',pick:'valg af felt',cancel:'annullering',accept:'åbning af spørgsmål',yes:'rigtigt svar',no:'forkert svar',skip:'lukning af spørgsmål',next:'næste trin',bonuslater:'udskydelse af lynquiz',bonusdirect:'direkte lynquiz',bonusstart:'start af lynquiz',bonusfinish:'afslutning af lynquiz'}
     const previous=h&&Object.hasOwn(labels,a)?snapshot(labels[a],at):null
     if(h&&a==='reset'){g.teams.forEach(discard);g=fresh()}
     else if(h&&p==='end'&&!g.bonus&&a==='bonuslater'&&!g.later){
       g.later=true
     }else if(h&&!g.bonus&&(
       (p==='end'&&a==='bonusstart'&&g.used.length===bonusStart)||
       (p==='lobby'&&a==='bonusdirect'&&g.teams.length>=2)
     )){
       delete g.later
       g.bonus={standalone:p==='lobby',completed:0,scores:Object.fromEntries(g.teams.map(t=>[t.id,0])),stats:{}}
       prepareBonus()
     }else if(h&&a==='bonusfinish'&&g.bonus&&['preview','reveal'].includes(p)){
       g.phase='end';g.id=null;g.buzz=null;delete g.since
     }else if(h&&p==='lobby'&&a==='remove'&&team(v)){discard(team(v));g.teams=g.teams.filter(t=>t.id!==v)}
     else if(h&&!g.bonus&&a==='turn'&&team(v)&&g.teams.length>=2&&(p==='lobby'||p==='board'||(p==='reveal'&&!g.turn&&g.used.length<25))){
       g.turn=v;g.phase='board';g.id=null
     }else if(h&&p==='board'&&a==='pick'&&Number.isInteger(v)&&v>=0&&v<bonusStart&&cards[v]&&!g.used.includes(v)){
       g.id=v;g.bids={};delete g.winners;g.phase='preview';delete g.since
     }else if(h&&!g.bonus&&p==='preview'&&a==='cancel'){
       g.id=null;g.phase='board'
     }else if(h&&p==='preview'&&a==='accept'){
       g.out=[];g.bids={};g.phase='open';g.since=at;delete g.musicOffset
     }else if(p==='open'&&a==='buzz'&&me&&!g.out.includes(me)){
       if(at-g.since>=duration(g.id))return view(s)
       const row=stat(me)
       row.fastest=Math.min(row.fastest??Infinity,Math.max(0,at-g.since-(g.musicOffset||0)))
       if(trackFor(g.id)!=null)g.musicOffset=Math.max(0,at-g.since)
       g.buzz=me;g.phase='judge'
     }else if(h&&p==='judge'&&['yes','no'].includes(a)){
       addScore(g.buzz,(a==='yes'?1:-1)*pointsFor(g.id))
       if(a==='yes'){stat(g.buzz).correct++;reveal(g.buzz)}
       else{
         g.out.push(g.buzz);g.buzz=null;g.phase='open';g.since=at-(g.musicOffset||0)
         if(g.out.length===g.teams.length)reveal(null)
       }
     }else if(h&&p==='open'&&a==='skip')reveal(null)
     else if(h&&p==='reveal'&&a==='next'&&g.bonus){
       if(g.bonus.completed===bonusBank.length){g.phase='end';g.id=null}
       else prepareBonus()
     }else if(h&&p==='reveal'&&a==='next'&&(g.turn||g.used.length===25)){
       g.phase=g.used.length===25?'end':'board';g.id=null
     }else return view(s)
     if(previous)g.undo=previous
     if(a==='remove')delete g.undo
     g.effect=a==='yes'?'right':a==='no'?'wrong':a
     publish()
     if(a==='remove'||a==='reset')presence()
   })
 })
 return server
}
module.exports=serve
if(require.main===module)serve(process.env.HOST_KEY,process.env.DATA_DIR||'./data').listen(process.env.PORT||3000,'0.0.0.0')
