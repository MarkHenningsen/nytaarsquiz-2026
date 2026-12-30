const svg=(d,cls='icon')=>'<svg aria-hidden="true" class="'+cls+'" viewBox="0 0 48 48" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">'+d+'</svg>'
const paths=[
'M16 34V12L39 6V28M16 19L39 13M16 34a6.5 5 -17 1 1-13 4a6.5 5 -17 1 1 13-4M39 28a6.5 5 -17 1 1-13 4a6.5 5 -17 1 1 13-4',
'M5 25L24 6H42V24L23 43Z M30 15a3 3 0 1 0 6 0a3 3 0 1 0-6 0M18 20l5 12m-7-5a2 2 0 1 0 4 0a2 2 0 1 0-4 0m7-4a2 2 0 1 0 4 0a2 2 0 1 0-4 0',
'M6 14Q6 10 10 10H38Q42 10 42 14V38Q42 42 38 42H10Q6 42 6 38ZM15 5V15M33 5V15M6 20H42M14 27H18M22 27H26M30 27H34M14 34H18M22 34H26',
'M5 18H43V39H5ZM5 18L4 11L41 4L43 11ZM12 10l6 5m5-7 6 5m4-7 6 5M21 24l9 5-9 5Z',
'M24 5V18M24 28V37M5 23H18M30 23H43M11 10L20 19M28 27L39 38M38 9L28 19M20 27L9 38M15 5L18 12M6 15L12 18M31 6L29 12M42 16L36 18M14 28L7 31M34 28L41 31M18 34L14 43M29 34L33 43',
'M4 8L17 16L24 14L31 16L44 8L39 31L24 43L9 31ZM9 31L17 29L24 39L31 29L39 31M14 23L18 25M34 23L30 25M17 16L10 15L13 19M31 16L38 15L35 19',
'M8 24a16 16 0 1 0 32 0a16 16 0 1 0-32 0M11 15A6 6 0 1 1 17 10M31 10A6 6 0 1 1 37 15M13 25a3 5 25 1 0 6 0a3 5 25 1 0-6 0M29 25a3 5 -25 1 0 6 0a3 5 -25 1 0-6 0M21 31h6l-3 3Z',
'M24 3L31 8L40 7L42 16L46 24L40 30L37 39L29 40L24 45L17 40L10 39L8 30L2 24L7 17L9 7L17 8ZM13 15L24 12L35 15L33 29L24 36L15 29ZM18 21L21 23M30 21L27 23M21 27h6l-3 3Z',
'M5 28L8 20A8 8 0 0 1 22 13H26A8 8 0 0 1 40 20L43 28Q43 40 24 40T5 28M13 17h3M32 17h3M14 30Q24 37 34 30',
'M12 27V17a12 12 0 1 1 24 0V27Q44 35 44 26M12 27Q4 35 4 26M16 28Q16 41 8 38M32 28Q32 41 40 38M21 29V38L17 42M27 29V38L31 42M18 19h1M29 19h1',
'M9 32Q8 5 24 5T39 32L32 40H16ZM16 40Q9 15 24 16Q39 15 32 40M21 21H27L24 25ZM18 13h1M29 13h1M11 42L19 40M37 42L29 40',
'M10 41L18 26L6 27L16 13L12 6L24 11L41 3L32 15Q43 22 39 40L26 34L24 41ZM18 18H20M24 11L32 15M28 21L31 31',
'M9 14L6 6L18 10H30L42 6L39 14L42 28L24 42L6 28ZM24 10V18M17 11L19 16M31 11L29 16M12 21L18 24M36 21L30 24M20 29H28L24 33ZM24 33V37',
'M24 14Q6 0 5 18Q5 26 15 25M24 14Q42 0 43 18Q43 26 33 25M14 24A10 13 0 1 0 34 24A10 13 0 1 0 14 24M15 20H33M15 28H33M24 37V42M19 11L15 5M29 11L33 5',
'M6 25Q20 9 31 26L39 23L43 16L44 28Q33 45 13 38Q4 35 6 25ZM12 29h2M20 17Q21 5 13 7M22 15Q27 5 31 10',
'M8 7L24 14L40 7V28L33 38L24 43L15 38L8 28ZM10 22a7 7 0 1 0 14 0a7 7 0 1 0-14 0M24 22a7 7 0 1 0 14 0a7 7 0 1 0-14 0M17 22h1M30 22h1M21 29L24 34L27 29',
'M10 18A7 7 0 1 1 19 9Q24 7 29 9A7 7 0 1 1 38 18Q45 40 24 40T10 18M17 22h1M30 22h1M20 31Q24 16 28 31Q24 34 20 31Z'
]
const icon=i=>svg('<path d="'+paths[i]+'"/>')
const labels=['Ræv','Panda','Løve','Frø','Blæksprutte','Pingvin','Enhjørning','Tiger','Bi','Hval','Ugle','Koala']
function badge(a){
 const i=state.avatars.indexOf(a)
 return '<i aria-label="'+labels[i]+'" style="--ink:'+['#f5b788','#a4dacf','#eed186','#b9ce91','#e5add2','#b1c9f3'][i%6]+'">'+icon(5+i)+'</i>'
}
const clock=svg(Array.from({length:60},(_,i)=>'<path transform="rotate('+i*6+' 24 24)" stroke-width="'+(i%5?.7:1.6)+'" d="M24 2v'+(i%5?2:6)+'"/>').join('')+'<path d="M24 11V24L16 16"/><circle cx="24" cy="24" r="2" fill="currentColor"/>','clock')
document.querySelector('header a').innerHTML=clock+'<span>Heimdalsdysten</span>'
// Engraved fan ornaments in opposite corners
const rays=Array.from({length:36},(_,j)=>'<path d="M0 0L'+(j*10)+' '+(350-j*10)+'"/>').join('')
const arcs=Array.from({length:8},(_,j)=>'<circle r="'+(120+5*j)+'"/>').join('')
document.body.insertAdjacentHTML('afterbegin','<div class="ornament" aria-hidden="true">'+[0,1,2,3].map(()=>'<svg viewBox="0 0 350 350" fill="none" stroke="currentColor" stroke-width=".7">'+rays+arcs+'<path stroke-width="2" d="M10 320V90H55V55H90V10H320M19 240V100H65V65H100V19H240"/></svg>').join('')+'</div>')
