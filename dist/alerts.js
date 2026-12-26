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
  let bell
  // Two short strikes in one local buffer, so the second ring doesn't
  // depend on JS timers or network latency during the map animation.
  function makeBell(ctx){
    const sound=ctx.createBuffer(1,ctx.sampleRate,ctx.sampleRate)
    const data=sound.getChannelData(0)
    for(const onset of [0,.378]){
      for(let i=Math.round(onset*ctx.sampleRate);i<data.length;i++){
        const t=i/ctx.sampleRate-onset
        const phase=2*Math.PI*858*t
        const envelope=Math.min(1,t/.006)*Math.exp(-5.9*t)*Math.min(1,(1-onset-t)/.025)
        data[i]+=envelope*(.16*Math.sin(phase)+.083*Math.sin(phase*1.008)
          +.115*Math.sin(phase*2.527)*Math.exp(-2*t)+.05*Math.sin(phase*3.913)*Math.exp(-9*t))
      }
    }
    return sound
  }
  function unlock() {
    try {
      const Audio = window.AudioContext || window.webkitAudioContext
      if (!Audio) return
      ctx ||= new Audio()
      if (ctx.state !== 'running') ctx.resume().catch(()=>{})
      bell ||= makeBell(ctx)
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
  function playBuffer(buffer){
    source=ctx.createBufferSource()
    source.buffer=buffer
    source.connect(ctx.destination)
    source.start()
  }
  function ring(){
    if(!voice || !touring || !playing || document.hidden || !bell)return false
    stop()
    playBuffer(bell)
    return true
  }
  async function speak(key){
    stop()
    const ticket=serial, clip=await buffers.get(key)
    if(ticket!==serial || !voice || !touring || document.hidden) return
    if(clip && ctx?.state==='running'){
      playBuffer(clip)
    } else if(window.speechSynthesis && window.SpeechSynthesisUtterance){
      const msg=new SpeechSynthesisUtterance(phrases[key])
      msg.lang='en-IN'
      msg.rate=1.09
      msg.onerror=e=>{if(ticket===serial && e.error!=='canceled')notice('Audio unavailable. Visual alerts are on.')}
      speechSynthesis.speak(msg)
    } else notice('Audio unavailable. Visual alerts are on.')
  }
  function arrival(name,start=false){
    if(!window.speechSynthesis||!window.SpeechSynthesisUtterance)return
    const msg=new SpeechSynthesisUtterance((start?'Heading to ':'End of route near ')+name)
    msg.lang='en-IN';msg.rate=1.09;speechSynthesis.speak(msg)
  }
  return {unlock,stop,speak,ring,arrival}
})()

const alertsById={
  15:['raised','Slow down','Raised road · Miramar'],
  4:['raised','Slow down','Raised road · Campal'],
  5:['works','Roadworks','Lane narrows · Campal'],
  6:['traffic','Traffic ahead','Waterfront congestion'],
  7:['crossing','Crossing ahead','Pedestrians · Santa Inez']
}
// The rider covers fewer metres while braking. Look ahead one real
// second at the selected playback speed, including the next slowdown.
let lastChime=-1
function prepareWarning(){
  if(!voice||!playing)return
  const upcoming=alerts.find(o=>o.m-metres>200)
  if(!upcoming || lastChime===upcoming.id || upcoming.m-metres>200+26*rate)return
  let m=metres
  for(let i=0;i<20;i++)m+=speedAt(m)*rate/20
  if(m>=upcoming.m-200 && guidance.ring())lastChime=upcoming.id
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
  prepareWarning()
  const next=alerts.find(o=>o.m>=metres&&o.m-metres<=200)
  const queued=metres>=trafficStart && metres<trafficEnd
  // Avoid very short gaps and pop-ups between two successive warnings.
  const justPassed=alerts.find(o=>o.id!==6&&metres>o.m&&metres-o.m<=6)
  const active=destination&&metres>=total?null:queued?places[6]:next||justPassed
  const id=destination&&metres>=total?destination.id:active?.id??(destination?-1:metres>=1490&&metres<=1720?1:metres>crossing?2:-1)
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
  const [clip,title,caption]=arrived&&destination?['','Route complete',destination.name]:active?alertsById[id]:['',arrived?'Arrived at Santa Inez':place.name,arrived?'Explore the church':'Tap to explore']
  if(shownKey!==key){
    shownKey=key
    currentId=id
    banner.hidden=false
    banner.className=active?'warning':'sight'
    if(arrived&&destination&&voice&&playing)guidance.arrival(destination.name)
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
