// Each sound is local. Only user gestures unlock audio on mobile browsers.
const guidance = (() => {
  const phrases = {
    raised: 'Slow down. Raised road ahead.',
    works: 'Roadworks ahead. The lane narrows.',
    traffic: 'Traffic ahead. Expect a slowdown.',
    crossing: 'Pedestrian crossing ahead.',
    enabled: 'Voice alerts are on.'
  }
  let ctx, source, serial = 0
  const buffers = new Map()
  function unlock() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      ctx ||= new Audio()
      if (ctx.state !== 'running') ctx.resume().catch(()=>{})
      for (const key in phrases) {
        if (!buffers.has(key)) buffers.set(key, fetch('voice/'+key+'.mp3')
          .then(res=>res.arrayBuffer()).then(bytes=>ctx.decodeAudioData(bytes)).catch(()=>null))
      }
    } catch { /* use device speech below */ }
  }
  function stop(){
    serial++
    if(source){source.stop();source=null}
    window.speechSynthesis?.cancel()
  }
  async function speak(key){
    stop()
    const ticket=serial, clip=await buffers.get(key)
    if(ticket!==serial || !voice || !touring || document.hidden) return
    if(clip && ctx?.state==='running'){
      source=ctx.createBufferSource()
      source.buffer=clip
      source.connect(ctx.destination)
      source.start()
    } else if(window.speechSynthesis && window.SpeechSynthesisUtterance){
      const msg=new SpeechSynthesisUtterance(phrases[key])
      msg.lang='en-IN'
      msg.onerror=e=>{if(ticket===serial && e.error!=='canceled')notice('Audio unavailable. Visual alerts are on.')}
      speechSynthesis.speak(msg)
    } else notice('Audio unavailable. Visual alerts are on.')
  }
  return {unlock,stop,speak}
})()

const alertsById={
  15:['raised','Slow down','Raised road · Miramar'],
  4:['raised','Slow down','Raised road · Campal'],
  5:['works','Roadworks','Lane narrows · Campal'],
  6:['traffic','Traffic ahead','Waterfront congestion'],
  7:['crossing','Crossing ahead','Pedestrians · Santa Inez']
}
let hideTimer,shownKey=''
function clearAlert(){
  clearTimeout(hideTimer)
  banner.hidden=true
  banner.className=''
  shownKey=''
  currentId=-1
  $('#announce').textContent=''
}
function updateBanner(){
  const next=alerts.find(o=>o.m>=metres&&o.m-metres<=200)
  const queued=metres>=trafficStart && metres<trafficEnd
  // Avoid very short gaps and pop-ups between two successive warnings.
  const justPassed=alerts.find(o=>o.id!==6&&metres>o.m&&metres-o.m<=6)
  const active=queued?places[6]:next||justPassed
  const id=active?.id??(metres>1380&&metres<=1720?1:metres>crossing?2:-1)
  const place=places[id]
  if(!place){
    if(shownKey && !banner.classList.contains('leaving')){
      banner.classList.add('leaving')
      hideTimer=setTimeout(clearAlert,230)
    }
    return
  }
  clearTimeout(hideTimer)
  banner.classList.remove('leaving')
  const arrived=metres>=total
  const key=String(id)+(queued?'queue':arrived?'arrival':'')
  const d=active?Math.max(0,Math.ceil((queued?trafficEnd:active.m)-metres)):0
  const [clip,title,caption]=active?alertsById[id]:['',arrived?'Arrived at Santa Inez':place.name,arrived?'Explore the church':'Tap to explore']
  if(shownKey!==key){
    shownKey=key
    currentId=id
    banner.hidden=false
    banner.className=active?'warning':'sight'
    const heading=queued?'Slow traffic':title
    banner.innerHTML='<i>'+ico(place.icon)+'</i><span><b>'+heading+'</b><small>'+caption+'</small></span>'+
      (active?'<strong><em></em><small>'+(queued?'remaining':'ahead')+'</small></strong><u></u>':ico('ChevronRight'))
    $('#announce').textContent=heading+'. '+(active?d+' metres '+(queued?'remaining. ':'ahead. '):'')+caption
    if(!matchMedia('(prefers-reduced-motion: reduce)').matches)
      banner.animate([{opacity:.2,transform:'translateY('+(active?'-14':'14')+'px) scale(.97)'},{opacity:1,transform:'none'}],{duration:310,easing:'cubic-bezier(.2,.8,.25,1)'})
  }
  if(!active)return
  const distance=banner.querySelector('em')
  const reading=d?d+' m':'Here'
  if(distance.textContent!==reading)distance.textContent=reading
  const status=banner.querySelector('strong small')
  const unit=!d?'now':queued?'remaining':'ahead'
  if(status.textContent!==unit)status.textContent=unit
  banner.classList.toggle('near',!queued&&d<=50)
  banner.style.setProperty('--approach',clamp(1-d/(queued?trafficEnd-trafficStart:200),0,1))
  if(voice && playing && next && !queued && spoken!==id){
    spoken=id
    guidance.speak(clip)
  }
}
