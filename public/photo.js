const photoFields=`
<fieldset class="photos">
 <legend>Holdbillede</legend>
 <div class="picks">
  <label><input id="camera" type="file" accept="image/*" capture="user">
   <svg viewBox="0 0 24 24"><path d="M3 7H7L9 4H15L17 7H21V20H3Z"/><circle cx="12" cy="13" r="4"/></svg>Tag foto</label>
  <label><input id="gallery" type="file" accept="image/*">
   <svg viewBox="0 0 24 24"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M3 18L9 13L12 16L17 10L21 15"/></svg>Vælg billede</label>
 </div>
 <div class="crop" hidden>
  <canvas width="256" height="256" aria-label="Forhåndsvisning af holdfoto"></canvas>
  <div>Træk i billedet for at flytte det
   <label>Zoom<input type="range" min="1" max="3" step=".01" value="1"></label>
   <button type="button" class="clear">Fjern billede</button>
  </div>
 </div>
 <p class="hint">Billedet kan ses af alle med spillets link. Det slettes ved nulstilling.</p>
</fieldset>
<span class="or">Eller vælg en figur</span>`
function portrait(t){
 return t.photo?'<i class="team-photo"><img src="/photo/'+t.id+'" alt=""></i>':badge(t.avatar)
}
function setupPhoto(f){
 const crop=f.querySelector('.crop'),canvas=crop.querySelector('canvas'),ctx=canvas.getContext('2d')
 const zoom=crop.querySelector('input'),error=f.querySelector('[role=alert]')
 const radios=[...f.querySelectorAll('[name=avatar]')]
 const submit=f.querySelector('[type=submit]')
 const photo={busy:false,active:false,encode(){
   const url=canvas.toDataURL('image/jpeg',.82)
   return (url.length<99000?url:canvas.toDataURL('image/jpeg',.55)).split(',')[1]
 }}
 let img,x=0,y=0,drag,choice=radios[0],job=0
 function paint(){
   const scale=256*Number(zoom.value)/Math.min(img.naturalWidth,img.naturalHeight)
   const w=img.naturalWidth*scale,h=img.naturalHeight*scale
   x=Math.min((w-256)/2,Math.max((256-w)/2,x))
   y=Math.min((h-256)/2,Math.max((256-h)/2,y))
   ctx.fillStyle='#102e2c';ctx.fillRect(0,0,256,256)
   ctx.drawImage(img,(256-w)/2+x,(256-h)/2+y,w,h)
 }
 function clear(){
   job++;img=null;drag=null
   ctx.clearRect(0,0,256,256)
   photo.busy=photo.active=submit.disabled=false
   crop.hidden=true;choice.checked=true;error.textContent=''
 }
 radios.forEach(r=>r.onchange=()=>{choice=r;clear()})
 crop.querySelector('button').onclick=clear
 zoom.oninput=paint
 canvas.onpointerdown=e=>{
   canvas.setPointerCapture(e.pointerId)
   drag={x,y,left:e.clientX,top:e.clientY}
 }
 canvas.onpointermove=e=>{
   if(!drag||!canvas.hasPointerCapture(e.pointerId))return
   x=drag.x+(e.clientX-drag.left)*256/canvas.clientWidth
   y=drag.y+(e.clientY-drag.top)*256/canvas.clientHeight
   paint()
 }
 for(const field of f.querySelectorAll('[type=file]'))field.onchange=async()=>{
   const file=field.files[0];field.value=''
   if(!file)return
   const task=++job
   photo.busy=submit.disabled=true
   error.textContent='Klargør foto…'
   const url=URL.createObjectURL(file)
   try{
     if(file.size>30*1024*1024||file.type==='image/svg+xml')throw Error()
     const next=new Image();next.src=url;await next.decode()
     if(task!==job)return
     img=next;x=y=0;zoom.value=1;paint()
     photo.active=true;crop.hidden=false
     choice.checked=false;error.textContent=''
   }catch{
     if(task===job)error.textContent='Kan ikke åbne billedet. Prøv JPG eller PNG under 30 MB.'
   }finally{
     URL.revokeObjectURL(url)
     if(task===job)photo.busy=submit.disabled=false
   }
 }
 return photo
}
