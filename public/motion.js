// Visual feedback only. Socket actions and input never wait for an animation.
const motion=(()=>{
 const reduce=matchMedia('(prefers-reduced-motion: reduce)')
 const all=q=>[...document.querySelectorAll(q)]
 const ease='cubic-bezier(.19,.82,.22,1)'
 function move(el,frames,duration,delay=0,easing=ease){
   if(el&&!reduce.matches)el.animate(frames,{duration,delay,easing,fill:'backwards'})
 }
 const rise=[{opacity:0,transform:'translateY(.45em)'},{opacity:1,transform:'none'}]
 function capture(){
   if(reduce.matches||!tv)return {}
   return {
     ranks:new Map(all('article').map(el=>[el.dataset.team,el.getBoundingClientRect().left])),
     tiles:all('.grid button').map(el=>el.getBoundingClientRect())
   }
 }
 function play(prev,s,before){
   const stage=document.querySelector('.stage')
   if(!stage||s.rev===prev?.rev)return
   const phase=s.phase
   const entering=phase!==prev?.phase
   const sameRound=!!s.bonus===!!prev?.bonus
   const delta=sameRound&&s.teams.map(t=>[t.id,t.score-(prev?.teams.find(a=>a.id===t.id)?.score??t.score)]).find(pair=>pair[1])
   if(delta)stage.dataset.verdict=delta[1]>0?'right':'wrong'
   if(!tv){
     if(phase==='judge'&&s.me===s.buzz)move(stage.querySelector('.callout'),rise,260)
     if(phase==='reveal')move(stage.querySelector('.answer'),rise,300)
     return
   }
   if(entering)sky(phase)
   if(reduce.matches)return
   if(phase==='lobby'&&entering)move(stage.querySelector('h1'),rise,850)
   if(phase==='board'){
     move(stage.querySelector('.turn'),rise,390)
     if(prev?.phase==='lobby'||!prev){
       all('.grid button').forEach((el,i)=>move(el,[
         {opacity:0,transform:'perspective(500px) rotateX(-54deg) translateY(15px)'},
         {opacity:1,transform:'none'}],460,(i%5)*52+Math.floor(i/5)*65))
     }else{
       const spent=stage.querySelectorAll('.grid button')[prev.id]
       if(spent)move(spent,[{color:'#ffe5a0',background:'#77562a'},{color:'#9eb8a85e',background:'#061f1e88'}],730)
     }
   }
   if(phase==='open'&&prev?.phase==='board'){
     const rect=before.tiles?.[s.id]
     const tag=stage.querySelector('.category')
     if(rect&&tag){
       const end=tag.getBoundingClientRect()
       const dx=rect.left+rect.width/2-end.left-end.width/2
       const dy=rect.top+rect.height/2-end.top-end.height/2
       move(tag,[{transform:'translate('+dx+'px,'+dy+'px) scale(1.25)',opacity:.4},{transform:'none',opacity:1}],410)
     }
     move(stage.querySelector('.question'),[{opacity:.5,transform:'translateY(8px)'},{opacity:1,transform:'none'}],310)
   }
   if(phase==='open'&&prev?.phase==='bonus-ready')move(stage.querySelector('.question'),rise,380)
   if(phase==='bonus-ready'&&entering)move(stage.querySelector('.bonus-intro'),rise,550)
   move(stage.querySelector('.callout'),[
     {opacity:0,transform:'scale(.84)'},{opacity:1,transform:'scale(1.04)',offset:.65},{transform:'scale(1)'}],460)
   move(stage.querySelector('.answer'),[{clipPath:'inset(0 49%)',opacity:0},{clipPath:'inset(0 0%)',opacity:1}],430)
   move(stage.querySelector('.result'),rise,420,120)
   if(phase==='end'){
     const first=stage.querySelector('.rank1')
     const delay=1000*parseFloat(first?.style.getPropertyValue('--wait')||0)
     for(let i=0;i<100;i++){
       const piece=document.createElement('div')
       piece.className='confetti'
       piece.style.cssText='left:'+Math.random()*100+'%;background:'+['#ffda88','#9ef1d4','#fff4d8','#ff927b'][i%4]
       stage.append(piece)
       const fall=piece.animate([{transform:'translate(0,-5vh)'},{transform:'translate('+(Math.random()*24-12)+'vw,105vh) rotate(650deg) rotateY(580deg)'}],{duration:2100+Math.random()*2200,delay:delay+Math.random()*900})
       fall.onfinish=()=>piece.remove()
     }
     move(stage.querySelector('h1'),[{opacity:0,transform:'scale(.74)'},{opacity:1,transform:'scale(1)'}],1000,180)
     move(stage.querySelector('h2'),rise,850,640)
   }
   for(const el of all('article')){
     const id=el.dataset.team
     const left=before.ranks?.get(id)
     if(left==null)move(el,rise,520)
     else if(delta){
       const dx=left-el.getBoundingClientRect().left
       if(dx)move(el,[{transform:'translateX('+dx+'px)'},{transform:'none'}],620,170)
     }
     const target=s.teams.find(t=>t.id===id)?.score
     const start=prev?.teams.find(t=>t.id===id)?.score
     const number=el.querySelector('b')
     if(sameRound&&number&&start!=null&&target!==start){
       const delta=[id,target-start],begin=performance.now()
       function count(now){
         if(!number.isConnected)return
         const t=Math.min(1,Math.max(0,(now-begin)/700))
         number.textContent=Math.round(start+delta[1]*(1-(1-t)**3))
         if(t<1)requestAnimationFrame(count)
       }
       requestAnimationFrame(count)
       const up=delta[1]>0
       const change=document.createElement('span')
       change.className='points-fly'
       change.textContent=(up?'+':'−')+Math.abs(delta[1])
       change.style.color=up?'#a4f5c2':'#ffb19a'
       el.append(change)
       move(el.querySelector('b'),[{color:change.style.color,transform:'scale(1.28)'},{color:'var(--gold)',transform:'none'}],760)
       move(change,[{opacity:0,transform:'translateY(8px)'},{opacity:1,offset:.24},{opacity:1,offset:.75},{opacity:0,transform:'translateY(-1.6em)'}],1550,0,'linear')
     }
   }
 }

 // A quiet field of drifting gold dust in the lobby and radial fireworks at midnight.
 let raf,canvas
 function sky(phase){
   cancelAnimationFrame(raf)
   canvas?.remove()
   if(reduce.matches||!tv||!['lobby','end'].includes(phase))return
   canvas=document.createElement('canvas')
   canvas.className='sky'
   canvas.setAttribute('aria-hidden','true')
   document.body.prepend(canvas)
   const ctx=canvas.getContext('2d')
   const start=performance.now()
   const seeds=Array.from({length:104},()=>[Math.random(),Math.random(),Math.random()])
   let last=-100
   function frame(now){
     raf=requestAnimationFrame(frame)
     if(now-last<30)return
     last=now
     const t=(now-start)/1000
     const w=innerWidth,h=innerHeight
     if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
     ctx.clearRect(0,0,w,h)
     ctx.fillStyle='#ffdc91'
     for(const [a,b,c] of seeds){
       const x=a*w+Math.sin(t*.38+b*30)*w*.015,y=((b+1-(t*(.012+c*.018))%1)%1)*h
       const r=(.001+c*.002)*h
       ctx.globalAlpha=(.5+.36*Math.sin(t*1.6+20*a))*(Math.abs(a-.5)*1.75)
       ctx.fillRect(x,y,r,r)
     }
     if(phase!=='end')return
     ctx.lineCap='round'
     for(let k=0;k<4;k++){
       const age=(t+6-[.15,.85,2.4,3.8][k])%6
       if(age>2.65)continue
       const x=w*[.18,.82,.09,.92][k],y=h*[.31,.26,.56,.58][k]
       ctx.strokeStyle=['#ffe2a1','#9ee4d7','#fac08e','#ffe2a1'][k]
       for(let j=0;j<90;j++){
         const angle=j*2.39996, speed=h*(.12+seeds[j][1]*.19)
         ctx.globalAlpha=Math.pow(1-age/2.65,.85)*(.72+.28*Math.sin(j+age*7)**2)
         ctx.lineWidth=h*(.0015+seeds[j][0]*.002)
         ctx.beginPath()
         for(const v of [Math.max(0,age-.23),age]){
           const r=speed*(1-Math.exp(-v*1.85))
           ctx.lineTo(x+Math.cos(angle)*r,y+Math.sin(angle)*r+h*.049*v*v)
         }
         ctx.stroke()
         const r=speed*(1-Math.exp(-age*1.85))
         ctx.fillStyle=ctx.strokeStyle
         ctx.beginPath()
         ctx.arc(x+Math.cos(angle)*r,y+Math.sin(angle)*r+h*.049*age*age,ctx.lineWidth*.88,0,Math.PI*2)
         ctx.fill()
       }
     }
   }
   raf=requestAnimationFrame(frame)
 }
 reduce.addEventListener('change',()=>{
   if(reduce.matches)document.getAnimations().forEach(a=>a.cancel())
   sky(state?.phase)
 })
 return {capture,play}
})()
