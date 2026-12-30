const show=(()=>{
 let connected=new Set(),draft
 function presence(ids){
   connected=new Set(ids)
   document.querySelectorAll('article[data-team]').forEach(row=>{
     const status=row.querySelector('.connection')
     if(status){
       const online=connected.has(row.dataset.team)
       status.classList.toggle('away',!online)
       status.textContent=online?'Online':'Offline'
     }
   })
   const info=document.querySelector('#connections')
   if(info&&state){
     const lost=state.teams.filter(t=>!connected.has(t.id))
     info.textContent=lost.length?'Offline · '+lost.map(t=>t.name).join(', '):state.teams.length+' hold online'
     info.classList.toggle('away',!!lost.length)
   }
 }
 function tools(s){
   if(s.phase==='lobby')return ''
   const pause=s.phase==='paused'?button('▶ Fortsæt','resume'):s.phase==='end'?'':button('Ⅱ Pause','pause','','alt')
   const undo=s.undoLabel?button('↶ Fortryd','undo','','alt'):''
   const edit=s.phase==='open'?'':button('± Point','points','','alt')
   return '<div class="tools">'+pause+undo+edit+'</div><div id="connections"></div>'
 }
 function adjust(s){
   const dialog=document.createElement('dialog')
   dialog.className='musicSetup'
   dialog.innerHTML='<form><h2>Ret point</h2><label>Hold<select required></select></label><label>Antal point<input type="number" inputmode="numeric" min="1" max="9999" step="1" value="100" required></label><div class="row"><button value="1" class="yes">Læg til</button><button value="-1" class="no">Træk fra</button></div><button type="button" class="alt">Annuller</button></form>'
   const select=dialog.querySelector('select')
   for(const t of s.teams)select.add(new Option(t.name+' · '+t.score+' point',t.id))
   dialog.querySelector('form').onsubmit=e=>{
     e.preventDefault()
     if(!e.submitter)return
     if(state.rev===s.rev)send('adjust',{id:select.value,amount:Number(e.submitter.value)*dialog.querySelector('input').valueAsNumber})
     dialog.close()
   }
   dialog.querySelector('.alt').onclick=()=>dialog.close()
   dialog.onclose=()=>dialog.remove()
   document.body.append(dialog);dialog.showModal()
 }
 function remember(old,s){
   if(!player)return
   const input=document.querySelector('#bid input')
   if(input&&s.phase==='paused')draft={id:old.id,room:old.room,value:input.value}
   if(s.phase!=='paused'&&(!s.priceGame||s.phase!=='open'))draft=null
 }
 function after(s){
   if(host)presence(connected)
   const input=document.querySelector('#bid input')
   if(input&&draft&&draft.id===s.id&&draft.room===s.room){input.value=draft.value;draft=null}
 }
 function finale(s,order,title){
   const spots=order.map(t=>({t,place:1+order.filter(o=>o.score>t.score).length})).filter(x=>x.place<=3)
   const places=[...new Set(spots.map(x=>x.place))].reverse()
   const podium=spots.map(({t,place})=>{
     const delay=places.indexOf(place)*1.6
     return '<div class="medal rank'+place+'" style="--wait:'+delay+'s"><small>'+place+'. plads</small><div>'+title(t)+'</div><b>'+t.score+' point</b></div>'
   }).join('')
   function award(key,label,format){
     const valid=order.filter(t=>Number.isFinite(s.stats?.[t.id]?.[key]))
     if(!valid.length)return ''
     const best=(key==='correct'?Math.max:Math.min)(...valid.map(t=>s.stats[t.id][key]))
     if(key==='correct'&&!best)return ''
     const winners=valid.filter(t=>s.stats[t.id][key]===best).map(t=>t.name)
     return '<div><small>'+label+'</small>'+winners.join(' · ')+'<b>'+format(best)+'</b></div>'
   }
   const awards=award('correct','Flest rigtige svar',n=>n+' rigtige')+
     award('fastest','Hurtigste buzz',n=>(n/1000).toLocaleString('da-DK',{minimumFractionDigits:2,maximumFractionDigits:3})+' sek.')+
     award('gap','Bedste prisgæt',n=>n===0?'Pletskud':kroner(n)+' fra')
   return '<div class="finale" style="--finish:'+((places.length-1)*1.6+.9)+'s"><h1>'+ (s.bonus?'Lynquizzens <em>vindere</em>':'Godt <em>nytår!</em>')+'</h1><div class="podium">'+podium+'</div><div class="awards">'+awards+'</div>'+(s.bonus?.mainWinners.length?'<p class="main-winner">Hovedspillets vinder · '+s.bonus.mainWinners.join(' · ')+'</p>':'')+'</div>'
 }
 return {tools,adjust,presence,remember,after,finale}
})()
