// One eight-second timeline drives the video, captions and progress.
// The poster sheet keeps the same timing if inline video is unavailable.
;(() => {
  const splash=document.getElementById('splash')
  const get=selector=>splash.querySelector(selector)
  const skip=get('#skip-intro'), movie=get('#flyby'), still=get('#still')
  const track=get('.track'), fill=track.firstElementChild, number=get('#percent')
  const title=get('#caption h2'), district=get('#caption span')
  const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches
  const places=[
    ['Palolem Beach','Canacona'],
    ['Immaculate Conception Church','Panaji'],
    ['Fort Aguada','Sinquerim'],
    ['Fontainhas','Panaji']
  ]
  const duration=8000
  let start,frame,scene=-1,last=-1,ready=false,finished=false,closing=false
  // Give each caption a separate clip. If the main thread is busy drawing
  // the map the video holds on the correct landmark until the next tick.
  function showClip(index){
    if(reduce)return
    movie.pause()
    movie.style.opacity=0
    movie.muted=true
    movie.src='intro-'+index+'.mp4'
    movie.play().then(()=>{
      if(!finished && scene===index)movie.style.opacity=1
    }).catch(()=>{}) // The matching still stays visible when autoplay is blocked.
  }
  const app=()=>document.getElementById('app')

  function reveal(){
    if(closing||!ready||!finished)return
    closing=true
    document.querySelector('meta[name="theme-color"]').content='#003e3c'
    splash.classList.add('done')
    const moveFocus=splash.contains(document.activeElement)
    function clear(){
      splash.remove()
      app().removeAttribute('inert')
      if(moveFocus)app().querySelector('button')?.focus({preventScroll:true})
      delete window.goaMapReady
    }
    if(reduce)clear()
    else setTimeout(clear,420)
  }
  function finish(){
    if(finished)return
    finished=true
    cancelAnimationFrame(frame)
    movie.pause()
    if(!ready)skip.textContent='Opening map…'
    reveal()
  }
  window.goaMapReady=()=>{
    ready=true
    reveal()
  }
  skip.addEventListener('click',finish)
  function tick(now){
    start??=now
    const elapsed=Math.min(now-start,duration)
    const fraction=elapsed/duration
    const progress=Math.floor(fraction*100)
    if(last!==progress){
      last=progress
      number.textContent=progress+'%'
      track.setAttribute('aria-valuenow',progress)
    }
    fill.style.transform='scaleX('+fraction+')'
    const current=Math.min(places.length-1,Math.floor(elapsed/2000))
    const local=elapsed-current*2000
    if(current!==scene){
      scene=current
      title.textContent=places[scene][0]
      district.textContent=places[scene][1]
      still.style.backgroundPosition=(scene%2)*100+'% '+Math.floor(scene/2)*100+'%'
      showClip(scene)
      if(!reduce){
        get('#caption').animate([{opacity:.4,transform:'translateY(7px)'},{opacity:1,transform:'none'}],
          {duration:300,easing:'ease-out'})
      }
    }
    if(!reduce){
      const opacity=Math.min(1,local/190,scene===3?1:(2000-local)/135)
      get('#miniature').style.opacity=opacity
      get('#miniature').style.transform='translateY('+(1-opacity)*5+'px)'
    }
    if(elapsed<duration)frame=requestAnimationFrame(tick)
    else finish()
  }
  frame=requestAnimationFrame(tick)
})()
