'use strict'
const E=Staccs, $=id=>document.getElementById(id)
const titles={classic:'UH OH!',party:'UH OH! PARTY',solo:'SOLOSTACCS',coop:'WILD OUT'}
const limits={classic:[2,5],party:[6,10],solo:[1,1],coop:[1,4]}
const suitNames=['Spades','Hearts','Clubs','Diamonds']
const arrows=['↑','↗','↘','↓','↙','↖']
const bots=['','Staccary','Pip','Pixel','Dash','Dot','Flip','Chip','Bits','Zap']
const artCache=new Map()
let g,cfg,moves,selected,timer,viewing=0,shield=false
let zoom=1,panX=0,panY=0,pan=null,carry=null,suppressClick=false
const toX=x=>x*86.60254,toY=y=>y*50
const modal=$('modal')
const name=i=>g.solo?'You':g.coop?'Player '+(i+1):i>=cfg.people?bots[i]:cfg.people===1?'You':'Player '+(i+1)
const cpu=i=>g.comp&&i>=cfg.people
const action=(type,text,cls='primary')=>'<button class="'+cls+'" data-act="'+type+'">'+text+'</button>'
const ui=(type,text,cls='')=>'<button class="'+cls+'" data-ui="'+type+'">'+text+'</button>'
const short=c=>E.label(c)
function start(settings) {
  cancelGesture()
  cfg=settings
  g=E.setup(cfg)
  viewing=0
  shield=false
  selected=null
  fit()
  render()
}
function dispatch(a) {
  cancelGesture()
  const old=g.board.length
  E.act(g,a)
  if(g.phase==='between'&&!g.missed.length)E.act(g,{type:'begin'})
  selected=null
  if(old!==g.board.length)fit()
  if(g.comp&&!g.result&&!cpu(E.actor(g))&&E.actor(g)!==viewing)shield=true
  render()
}
function schedule() {
  clearTimeout(timer)
  if(modal.open||g.result||shield||!g.comp)return
  const missedHuman=g.missed.find(i=>!cpu(i))
  if(missedHuman!==undefined&&cfg.people<g.count) {
    timer=setTimeout(()=>dispatch({type:'catch',who:missedHuman}),900)
  } else if(g.phase==='between') {
    if(cfg.people===1)timer=setTimeout(()=>dispatch({type:'begin'}),2800)
  } else if(cpu(E.actor(g))) {
    timer=setTimeout(()=>dispatch(E.bot(g)),g.phase==='call'?850:1150)
  }
}
function render() {
  moves=E.options(g)
  document.body.classList.toggle('finished',!!g.result)
  // Offer an automatic preview only when there is one playable card.
  if(!g.comp&&g.phase==='play'&&moves.length&&selected==null&&moves.every(m=>m.c===moves[0].c))
    selected=moves[0].c.id
  $('mode').innerHTML=titles[g.mode]+' <small>▾</small>'
  const who=E.actor(g),human=!cpu(who)&&!shield
  const seatList=g.hands.map((h,i)=>{
    if(g.comp&&i===viewing)return ''
    const active=i===who&&!g.result
    const fan=g.count===2&&g.comp?'<div class="fan">'+Array.from({length:Math.min(h.length,12)},(_,j)=>
      '<i style="--j:'+(j-(Math.min(h.length,12)-1)/2)+'">'+Art.svg({},true)+'</i>').join('')+'</div>':''
    return '<div class="seat '+(active?'active':'')+'">'+fan+'<div class="tag">'+(cpu(i)?'<span class="botFace"><i></i></span>':'')+name(i)+' <b>'+h.length+'</b></div></div>'
  }).join('')
  $('seats').innerHTML=g.comp?seatList:g.coop?seatList:'<div class="tag">Pass '+g.pass+' &nbsp; · &nbsp; '+g.board.length+' / '+g.total+' placed</div>'
  $('seats').className=g.count===2&&g.comp?'duel':''
  $('seats').querySelector('.active')?.scrollIntoView({inline:'nearest',block:'nearest'})
  const canDraw=human&&g.pile.length>0&&(g.phase==='draw' || (g.phase==='play'&&!moves.length))
  $('deck').disabled=!canDraw
  $('deck').innerHTML=(g.pile.length?Art.pile(g.pile.length):'<div class="empty"></div>')+'<span class="pileLabel">Draw pile <b>'+g.pile.length+'</b></span>'
  const top=g.discard.at(-1)
  $('discard').hidden=!g.solo
  $('discard').disabled=!moves.some(m=>m.c===top)
  $('discard').classList.toggle('chosen',!!top&&selected===top.id)
  $('discard').setAttribute('aria-pressed',String(!!top&&selected===top.id))
  $('discard').dataset.card=top?.id??''
  $('discard').innerHTML=(top?Art.svg(top):'<div class="empty"></div>')+'<span class="pileLabel">Discard <b>'+g.discard.length+'</b></span>'
  const last=g.board.at(-1)
  const wild=last.c.r==='W'
  $('notice').innerHTML=(wild?'<span>'+arrows[last.d]+' '+(last.call?suitNames[E.suits.indexOf(last.call)]+' '+last.call:'Any suit')+'</span>':'')+
    (g.blocks.length?'<span>Zero top blocked</span>':'')+(g.comp&&g.count>2?'<span>'+(g.dir===1?'↻ Clockwise':'↺ Reversed')+'</span>':'')
  showStatus(human,canDraw)
  showHand(human)
  drawBoard()
  schedule()
}
function showStatus(human,canDraw) {
  const who=E.actor(g),phase=g.phase
  let headline=g.comp?(cfg.people===1?'Your turn':name(who)+'’s turn'):g.solo?'Solo':name(who)
  let info='',buttons=''
  const caught=g.missed.filter(i=>cpu(i)||cfg.people>1)
  if (g.result) {
    headline=resultText()
    info=g.comp?(g.result.reason==='empty'?'Draw pile empty':'Hand cleared!'):g.board.length+' / '+g.total+' cards placed'
    buttons=ui('again','Play again','primary')+ui('setup','New game','light')
    if(g.solo&&g.pass===1&&g.discard.length)buttons=action('retry','Second chance')+buttons
  } else if(shield) {
    headline='Pass to '+name(who)
    buttons=ui('reveal','Show hand','primary')
  } else if(phase==='between') {
    headline='Next up'
    info=name(g.upcoming)
    buttons=action('begin','Start turn')
  } else if(!human) {
    headline=name(who)
    info=phase==='gift'?'Choosing a gift…':phase==='counter'?'Considering a counter…':phase==='call'?'One card left…':'Thinking…'
  } else if(phase==='call') {
    headline='One card left!'
    info='Say it aloud'
    buttons=action('call','UH OH!')+action('skip','Continue without calling','light')
  } else if(phase==='gift') {
    headline='Queen'
    info='Give '+name(g.turn)+' a card · '+g.attack.left+' due'
    if(selected!=null)buttons=action('give','Give '+short(g.hands[who].find(c=>c.id===selected)))
  } else {
    if(phase==='counter') {
      headline=g.attack.r+' attack'
      info=moves.length?'Counter with another '+g.attack.r:'No counter available'
      buttons=action('take',(g.attack.r==='Q'?'Receive ':'Draw ')+g.attack.n,moves.length?'light':'primary')
    } else if(phase==='multi') {
      headline='Multiple'
      info='Play another '+g.board[g.chain].c.r+' on its side'
      buttons=action('stop','End turn','light')
    } else if(canDraw) {
      info=g.comp?'No legal play':moves.length?'Play the discard or draw':'Draw to continue'
      buttons=action('draw','Draw 1')
    } else if(g.solo&&phase==='draw')info='Pile empty · Play the top discard'
    else info='Tap or drag a glowing card'
    if(selected!=null) {
      const choices=moves.filter(m=>m.c.id===selected)
      if(choices.length){
        const c=choices[0].c
        info=short(c)+' · Tap a cyan surface'
        if(g.comp)info+=({A:' · Extra turn',J:' · Draw 1',K:' · Draw 2',Q:' · Give 1',W:' · Rotate',0:g.count>2?' · Block & reverse':' · Block'}[c.r]||'')
      }
    }
  }
  if(!g.result)for(const i of caught)buttons+='<button class="catch" data-catch="'+i+'">Catch '+name(i)+'</button>'
  $('status').innerHTML='<div class="prompt"><strong>'+headline+'</strong>'+(info?'<span>'+info+'</span>':'')+'</div>'+(buttons?'<div class="actions">'+buttons+'</div>':'')
}
function resultText(){
  if(!g.comp)return ({perfect:'Perfect win!',complete:g.coop?'Team complete!':'Deck complete!',stuck:g.coop?'Team finish':'No moves left'})[g.result.reason]
  const w=g.result.winners
  return w.length>1?'Tie · '+w.map(name).join(', '):name(w[0])+(name(w[0])==='You'?' win!':' wins!')
}
function showHand(human){
  const who=g.comp?viewing:g.turn
  const hidden=shield||(g.comp&&cfg.people>1&&g.phase==='between'&&g.upcoming!==viewing)
  const cards=hidden?[]:g.hands[who]
  const hand=$('hand'), before=hand.scrollLeft
  hand.style.setProperty('--n',Math.max(cards.length,1))
  hand.className=cards.length>8?'many':''
  hand.innerHTML=cards.map((c,i)=>{
    const valid=human&&(g.phase==='gift'||moves.some(m=>m.c===c))
    const active=selected===c.id
    return '<button class="card '+(valid?'valid ':'')+(active?'chosen':'')+'" data-card="'+c.id+'" aria-label="'+short(c)+'" aria-pressed="'+active+'" '+(valid?'':'disabled')+' style="--i:'+(i-(cards.length-1)/2)+'">'+Art.svg(c)+'<span>'+short(c)+'</span></button>'
  }).join('')
  if(!cards.length&&!hidden&&!g.result) {
    const recent=g.log.at(-1)
    let message=g.solo?'Play all '+g.total+' cards in one structure.':'Keep the four branches separate.'
    if(recent?.msg.startsWith('drew ')){
      const card=recent.msg.slice(5)
      message=g.solo?card+' went to the discard pile.':name(recent.who)+' kept '+card+' for later.'
    }
    hand.innerHTML='<div class="waiting">'+message+'</div>'
  }
  hand.scrollLeft=before
  hand.classList.toggle('scrollable',hand.scrollWidth>hand.clientWidth)
  $('handInfo').innerHTML=hidden?'Hand hidden':g.comp?(cfg.people===1?'Your hand':name(who))+' &nbsp; · &nbsp; '+cards.length+(cards.length===1?' card':' cards'):g.coop?g.board.length+' / 60 placed':'Discard pile &nbsp; · &nbsp; '+g.discard.length
  if(g.result) $('handInfo').textContent=g.comp?g.hands.map((h,i)=>name(i)+' '+h.length).join('  ·  '):g.solo?'Pass '+g.pass+'  ·  '+g.discard.length+' left in discard':'Four branches  ·  '+g.hands.flat().length+' unplaced'
}
function fit(){zoom=1;panX=panY=0}
function drawBoard(){
  const board=$('board'),w=board.clientWidth,h=board.clientHeight
  if(!w||!h)return
  // A wrapped prompt can resize the field just after keyboard selection.
  // Restore the same contact if a redraw replaces its focused SVG node.
  const focused=board.contains(document.activeElement)?document.activeElement.dataset.contact:null
  const targetId=carry?.active?carry.c.id:selected
  const xs=g.board.map(p=>toX(p.x)),ys=g.board.map(p=>toY(p.y))
  const l=Math.min(...xs),r=Math.max(...xs),u=Math.min(...ys),v=Math.max(...ys)
  const scale=Math.min(w/(r-l+220),h/(v-u+236),1.34)*zoom
  const ox=w/2-(l+r)/2*scale+panX,oy=h/2-(u+v)/2*scale+panY
  const edge=g.edge
  let cards='<rect class="edge" x="'+toX(edge.left)+'" y="'+toY(edge.top)+'" width="'+toX(edge.right-edge.left)+'" height="'+toY(edge.bottom-edge.top)+'"/>'
  const hit=[]
  g.board.forEach((p,i)=>{
    const key=short(p.c)
    if(!artCache.has(key))artCache.set(key,Art.cube(p.c))
    const tf='translate('+xs[i]+' '+ys[i]+') rotate('+p.d*60+')'
    let content=artCache.get(key)
    if(i<g.lock)content+='<path d="M0 -100L86.6 -50V50L0 100L-86.6 50V-50Z" fill="#0d418da8"/>'
    if(g.blocks.includes(i))content+=Art.plane(0,'<path d="M0 0H100V100H0Z" fill="#ef143445"/><circle cx="50" cy="50" r="31" stroke="#e31332" fill="white" stroke-width="7"/><path d="M28 28L72 72" stroke="#e31332" stroke-width="8"/>')
    cards+=Art.group(tf,content)
    for(const {c,spot} of moves) {
      if(c.id!==targetId)continue
      for(const f of spot.contacts.filter(f=>f.i===i)){
        const face=['top','side','face'].indexOf(f.kind)
        const desc='Place '+short(c)+' on '+short(p.c)+' '+f.kind
        hit.push('<g transform="'+tf+'" data-spot="'+spot.key+'" data-contact="'+i+'-'+face+'" class="hit" role="button" tabindex="0" aria-label="'+desc+'"><title>'+desc+'</title>'+
          Art.plane(face,'<rect x="2" y="2" width="96" height="96" fill="#00efff" fill-opacity=".62" stroke="#aaffff" stroke-width="4"/>')+'</g>')
      }
    }
  })
  board.setAttribute('viewBox','0 0 '+w+' '+h)
  board.innerHTML=Art.group('translate('+ox+' '+oy+') scale('+scale+')','<g class="structure">'+cards+'</g>'+hit.join(''))
  if(focused)board.querySelector('[data-contact="'+focused+'"]')?.focus({preventScroll:true})
}
function popup(kind,content){
  cancelGesture()
  clearTimeout(timer)
  modal.dataset.panel=kind
  modal.innerHTML=ui('close','×','close')+content
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function setupForm(settings={...cfg}){
  const mode=settings.mode, [min,max]=limits[mode]
  const comp=['classic','party'].includes(mode)
  const list=(a,b,v)=>Array.from({length:b-a+1},(_,j)=>'<option '+(v===a+j?'selected':'')+'>'+(a+j)+'</option>').join('')
  popup('setup','<h2>New game</h2><div class="modes">'+Object.keys(titles).map((key,i)=>
    '<button data-mode="'+key+'" class="'+(mode===key?'on':'')+'"><i>'+(i+1)+'</i><span>'+titles[key]+'<small>'+['2–5 players','6–10 players','1 player','1–4 co-op'][i]+'</small></span></button>').join('')+
    '</div><p>'+({classic:'Empty your hand first. Play a match if you can, or draw one and stop.',party:'Play UH OH! with two decks on a larger table.',solo:'Use the entire deck. Play a fitting discard or draw the next card.',coop:'Build four separate branches together. Keep unmatched cards for a later turn.'})[mode]+'</p>'+
    (max>1?'<label>Players<select id="count">'+list(min,max,settings.count)+'</select></label>':'')+
    (comp?'<label>Local humans<select id="people">'+list(1,settings.count,settings.people)+'</select></label><small>Remaining seats are computer players. Humans share this screen.</small>'+
    '<label>Catch a missed call<select id="deadline"><option value="own">Until their next turn</option><option value="next" '+(settings.deadline==='next'?'selected':'')+'>Until next player starts</option></select></label>':
    mode==='solo'?'<label>Remove all four Wilds<input type="checkbox" id="noWild" '+(settings.noWild?'checked':'')+'></label>':'<small>Play together on this screen. Each player keeps a separate hand.</small>')+
    ui('deal','Deal cards','primary wide')+'<small>Dealing replaces this match. FACE OFF has no published rules.</small>')
  modal.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{
    const m=b.dataset.mode
    setupForm({mode:m,count:limits[m][0],people:1,deadline:$('deadline')?.value})
  })
  if(comp)$('count').onchange=()=>$('people').innerHTML=list(1,+$('count').value,Math.min(+$('people').value,+$('count').value))
  modal.querySelector('[data-ui="deal"]').onclick=()=>{
    const count=+$('count')?.value||1
    modal.close()
    start({mode,count,people:+$('people')?.value||count,noWild:!!$('noWild')?.checked,deadline:$('deadline')?.value||'own'})
  }
}
function rotateWild(m){
  const {spot,c}=m
  let d,s
  const choices=[]
  for(let j=1;j<=5;j++){
    const rotation=(spot.d+j)%6
    const p={x:spot.x,y:spot.y,d:rotation,c,b:spot.b}
    const active=E.surfaces({...g,board:[...g.board,p],lock:g.board.length}).some(o=>o.contacts.some(f=>f.kind==='top'))
    choices.push({rotation,active})
  }
  d=(choices.find(k=>k.active)||choices[0]).rotation
  function show(){
    const ok=choices.find(k=>k.rotation===d).active
    popup('wild','<h2>Turn the Wild</h2><div class="preview">'+Art.svg(c,false,d)+'</div><p>Choose a new top direction. Earlier cards lock.</p><div class="choices">'+choices.map(k=>
      '<button data-rot="'+k.rotation+'" class="'+(d===k.rotation?'on':'')+'" title="'+(k.active?'Open':'Blocked')+'">'+arrows[k.rotation]+(k.active?'':'<sup>!</sup>')+'</button>').join('')+'</div>'+
      (ok?'':'<p class="warn">This direction blocks the next play. The pile may run out.</p>')+
      (g.comp?'<h3>Call a suit</h3><div class="choices">'+E.suits.map((v,i)=>'<button data-suit="'+v+'" aria-label="'+suitNames[i]+'" class="'+(v===s?'on ':'')+(i%2?'red':'')+'">'+v+'</button>').join('')+'</div>':'')+
      '<button class="primary wide" id="confirm" '+(g.comp&&!s?'disabled':'')+'>Play Wild '+arrows[d]+' '+(s||'')+'</button>')
    modal.querySelectorAll('[data-rot]').forEach(b=>b.onclick=()=>{d=+b.dataset.rot;show()})
    modal.querySelectorAll('[data-suit]').forEach(b=>b.onclick=()=>{s=b.dataset.suit;show()})
    $('confirm').onclick=()=>{modal.close();dispatch({type:'place',id:c.id,key:spot.key,d,s})}
  }
  show()
}
function help(){
  popup('help','<h2>How to play</h2><div class="sample">'+Art.svg({r:'8',s:'♥'})+'<div><b>Top</b> · Same suit<br><b>Right</b> · Same number<br><b>Left</b> · Same letter</div></div>'+
    '<p>Drag a glowing card onto a cyan surface. Release when the preview snaps into place. Or select a card, then tap a cyan surface. With a keyboard, press Enter or Space to select, Tab between targets and Enter to play. Escape cancels.</p>'+
    '<p>All fully covered surfaces must match. A clipped or blocked face is closed. Drag the board to pan. Use +, − or fit to change the view.</p>'+
    (g.comp?'<h3>Empty your hand first</h3><p>Play if possible. Otherwise draw one and stop. Extend a matching number on its right with more copies in the same turn. This includes Zero.</p>'+
    '<p>Say <b>UH OH!</b> aloud at one card, even between multiples or before a Queen gift. Press UH OH! to record it. A missed call costs three if caught '+(g.deadline==='own'?'before your next turn.':'before the next player starts.')+'</p>'+
    '<h3>Card powers</h3><p><b>0</b> · Blocks its top for the next turn. Reverses with 3+ players.<br><b>J / K</b> · Next player draws one / two.<br><b>Q</b> · Give the next player a card of your choice.<br><b>A</b> · Play again, unless you just won.</p>'+
    '<p>Counter J, Q or K with the same letter to pass the total on. The last Queen player gives the accumulated gifts. Take the penalty, then play normally.</p>'+
    '<p><b>Wild</b> · Cover a top, rotate and call a suit. Older cards lock. Match the new top or play another Wild. A lone Wild must draw. If the pile runs out, the smallest hand wins. Equal smallest hands tie.</p>':
    g.solo?'<p>Draw and play if possible. Unplayable cards go to discard. You may play the top discard instead of drawing. Wilds rotate and lock the old build. Any suit can follow. Other powers are off.</p><p>Use all cards in one pass for a perfect win. If stuck after the pile runs out, you can flip the discards for a second chance.</p>':
    '<p>Draw and build on any one branch. If a card won’t fit, keep it. Play a fitting held card first on your next turn. Branches may block each other but never join. Card powers are off. Finish together when no cards or matches remain.</p>')+
    '<small>See README.md for table conventions and the coverage report.</small>')
}
// Selection is local UI state. Keep the source button, scroll position,
// keyboard focus and opponent timers intact while browsing placements.
function selectCard(id,keyboard=false){
  selected=id
  for(const button of document.querySelectorAll('[data-card]')){
    const active=id!=null&&button.dataset.card===String(id)
    button.setAttribute('aria-pressed',String(active))
    button.classList.toggle('chosen',active)
  }
  showStatus(true,!$('deck').disabled)
  drawBoard()
  if(keyboard&&id!=null)
    document.querySelector('[data-spot],[data-act="give"]')?.focus({preventScroll:true})
}
function playAt(id,key){
  if(modal.open||shield||cpu(E.actor(g)))return
  const m=E.options(g).find(m=>m.c.id===id&&m.spot.key===key)
  if(!m)return
  if(m.c.r==='W')rotateWild(m)
  else dispatch({type:'place',id,key})
}
// A captured pointer can still produce a click after release, even over
// a different control. Consume just the pointer click following the drag.
document.addEventListener('click',e=>{
  if(suppressClick&&e.detail>0){
    e.preventDefault()
    e.stopImmediatePropagation()
    suppressClick=false
  }
},true)
document.addEventListener('click',e=>{
  const el=e.target.closest('button,[data-spot]')
  if(!el||el.disabled)return
  const {act,ui:cmd,card,spot,catch:who}=el.dataset
  if(act)return dispatch({type:act,id:selected})
  if(who!=null)return dispatch({type:'catch',who:+who})
  if(card!=null){
    const toggle=selected===+card&&e.detail>0&&(g.comp||g.phase==='draw')
    return selectCard(toggle?null:+card,e.detail===0)
  }
  if(spot!=null)return playAt(selected,spot)
  switch(cmd){
    case 'close':modal.close();break
    case 'setup':setupForm();break
    case 'again':start(cfg);break
    case 'help':help();break
    case 'log':popup('log','<h2>Move history</h2>'+g.log.slice().reverse().map(l=>'<div class="event"><b>'+name(l.who)+'</b> '+l.msg+'</div>').join('')+'<p>Opening deal · '+titles[g.mode]+'</p>');break
    case 'reveal':viewing=E.actor(g);shield=false;render();break
    case 'plus':zoom=Math.min(12,zoom*1.35);drawBoard();break
    case 'minus':zoom=Math.max(.3,zoom/1.35);drawBoard();break
    case 'fit':fit();drawBoard();break
  }
})
modal.onclose=schedule
document.addEventListener('keydown',e=>{
  if(modal.open)return
  if(carry||pan){
    if(e.key==='Escape')cancelGesture()
    return
  }
  if(e.key==='Escape'&&selected!=null){
    const source=document.querySelector('[data-card="'+selected+'"]')
    selectCard(null)
    source?.focus()
  }
  if(e.target.hasAttribute('data-spot')&&['Enter',' '].includes(e.key)){
    e.preventDefault()
    if(!e.repeat)playAt(selected,e.target.dataset.spot)
  }
})

// Project engine spots through the same SVG transform used for the board,
// including the player's zoom, pan and any rotated build.
function dropTarget(x,y){
  const el=document.elementFromPoint(x,y)
  if(!el||!$('board').contains(el))return null
  const key=el.closest('[data-spot]')?.dataset.spot
  if(key)return carry.targets.find(m=>m.spot.key===key)
  // Allow a little tolerance over empty table, never over a wrong face.
  if(el.closest('.structure g'))return null
  let nearest=null,limit=carry.touch?22:14
  for(const target of carry.targets){
    const distance=Math.hypot(x-target.x,y-target.y)
    if(distance<limit){nearest=target;limit=distance}
  }
  return nearest
}
function liftCard(){
  carry.active=true
  suppressClick=true
  carry.source.classList.add('lifting')
  drawBoard()
  const matrix=$('board').firstElementChild.getScreenCTM()
  carry.targets=moves.filter(m=>m.c.id===carry.c.id).map(({spot})=>{
    const {x,y}=new DOMPoint(toX(spot.x),toY(spot.y)).matrixTransform(matrix)
    return {spot,x,y}
  })
  carry.snapWidth=Math.min(176*matrix.a,innerWidth*.7,innerHeight*.45)
  const ghost=document.createElement('div')
  ghost.id='floatingCard'
  ghost.setAttribute('aria-hidden','true')
  ghost.innerHTML=Art.svg(carry.c)
  document.body.append(ghost)
  carry.ghost=ghost
}
function moveCard(x,y){
  const target=dropTarget(x,y)
  const {ghost,touch}=carry
  if(carry.hover!==target){
    carry.hover=target
    ghost.classList.toggle('snapped',!!target)
    for(const hit of $('board').querySelectorAll('[data-spot]'))
      hit.classList.toggle('snap',hit.dataset.spot===target?.spot.key)
  }
  ghost.style.width=target?carry.snapWidth+'px':''
  ghost.style.left=(target?.x??x)+'px'
  ghost.style.top=(target?.y??(y-(touch?46:12)))+'px'
  const angle=(target?.spot.d??0)*60
  ghost.style.setProperty('--upright',-angle+'deg')
  ghost.style.transform='translate(-50%,-50%) rotate('+angle+'deg)'
}
function cancelGesture(){
  const gesture=carry||pan
  if(!gesture)return
  carry=pan=null
  if(gesture.source.hasPointerCapture(gesture.pointer))gesture.source.releasePointerCapture(gesture.pointer)
  if(gesture.ghost){
    gesture.ghost.remove()
    gesture.source.classList.remove('lifting')
    drawBoard()
  }
}
document.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  suppressClick=false
  if(modal.open)return
  cancelGesture()
  const point={pointer:e.pointerId,x:e.clientX,y:e.clientY,active:false}
  const source=e.target.closest('[data-card]:enabled')
  if(source){
    const match=moves.find(m=>m.c.id===+source.dataset.card)
    if(!match)return // Queen gifts are chosen, never placed.
    carry={...point,c:match.c,source,touch:e.pointerType==='touch'}
    source.setPointerCapture(e.pointerId)
  }else if($('field').contains(e.target)){
    pan={...point,x0:panX,y0:panY,source:$('field')}
  }
})
window.addEventListener('pointermove',e=>{
  const gesture=carry||pan
  if(!gesture||gesture.pointer!==e.pointerId)return
  const dx=e.clientX-gesture.x,dy=e.clientY-gesture.y
  if(!gesture.active&&Math.hypot(dx,dy)<(carry?.touch?9:6))return
  if(carry){
    if(!carry.active)liftCard()
    moveCard(e.clientX,e.clientY)
  }else{
    if(!pan.active){
      pan.active=suppressClick=true
      pan.source.setPointerCapture(e.pointerId)
    }
    panX=pan.x0+dx
    panY=pan.y0+dy
    drawBoard()
  }
})
window.addEventListener('pointerup',e=>{
  if((carry||pan)?.pointer!==e.pointerId)return
  const target=carry?.active&&dropTarget(e.clientX,e.clientY)
  const id=carry?.c.id
  cancelGesture()
  if(target)playAt(id,target.spot.key)
})
for(const event of ['pointercancel','lostpointercapture'])
  window.addEventListener(event,e=>{
    if((carry||pan)?.pointer===e.pointerId)cancelGesture()
  })
window.addEventListener('blur',cancelGesture)
window.addEventListener('resize',()=>{
  cancelGesture()
  fit()
  const hand=$('hand')
  hand.classList.toggle('scrollable',hand.scrollWidth>hand.clientWidth)
  drawBoard()
})
$('brand').innerHTML=Art.logo()
start({mode:'classic',count:2,people:1,deadline:'own'})
new ResizeObserver(drawBoard).observe($('field'))
