'use strict'
// Used directly by the offline page and the Node tests.
const Staccs = (() => {
  const suits = ['♠','♥','♣','♦']
  const ranks = '0 2 3 4 5 6 7 8 9 10 J Q K A'.split(' ')
  const number = c => ranks.indexOf(c.r) >= 0 && ranks.indexOf(c.r) < 10
  const label = c => c.r === 'W' ? 'Wild' : c.r + c.s
  const mod = (n,d=6) => (n+d)%d
  function deck(count=1, wild=true) {
    const cards = []
    for (let i=0;i<count;i++) {
      for (const s of suits) for (const r of ranks) cards.push({s,r})
      if (wild) for (let j=0;j<4;j++) cards.push({r:'W'})
    }
    return cards.map((c,id)=>({...c,id}))
  }
  function shuffle(a,rng) {
    for (let i=a.length-1;i>0;i--) {
      const j=Math.floor(rng()*(i+1))
      ;[a[i],a[j]]=[a[j],a[i]]
    }
    return a
  }

  // Coordinates in half widths and quarter heights. Each card owns six
  // equilateral triangles. Index them by three times their centroid.
  const dirs = [[0,-2],[1,-1],[1,1],[0,2],[-1,1],[-1,-1]]
  const faces = ['top','side','face']
  const step = (p,d) => ({x:p.x+dirs[d][0],y:p.y+dirs[d][1]})
  function triangle(p,i) {
    const a=dirs[i], b=dirs[(i+1)%6]
    return (3*p.x+a[0]+b[0])+','+(3*p.y+a[1]+b[1])
  }
  function surfaces(g) {
    const visible=new Map(), all=[]
    for (let i=0;i<g.board.length;i++) {
      const p=g.board[i]
      for (let k=0;k<3;k++) {
        const d=mod(p.d+2*k)
        const f={p,i,kind:faces[k],to:step(p,d),keys:[triangle(p,mod(d-1)),triangle(p,d)]}
        all.push(f)
        for (const key of f.keys) visible.set(key,f)
      }
    }
    // A target is a full rhombus. The corner of a new card may clip
    // a different face (manual pp. 6, 8). That face then ceases to be open.
    const open=f=>f.i>=g.lock && f.keys.every(k=>visible.get(k)===f) &&
      !(f.kind==='top' && g.blocks.includes(f.i))
    const spots=new Map()
    for (const f of all) {
      if (!open(f)) continue
      const {x,y}=f.to, key=x+','+y
      if (spots.has(key) || x-1<g.edge.left || x+1>g.edge.right ||
          y-2<g.edge.top || y+2>g.edge.bottom) continue
      const overlaps=new Map()
      for (let j=0;j<6;j++) {
        const occupant=visible.get(triangle(f.to,j))
        if (occupant) {
          const list=overlaps.get(occupant.i)||[]
          list.push(occupant)
          overlaps.set(occupant.i,list)
        }
      }
      const contacts=[]
      let blocked=false
      for (const list of overlaps.values()) {
        const other=list[0]
        if (list.length===1 && (other.to.x!==x || other.to.y!==y)) continue
        if (list.length!==2 || other!==list[1] || !open(other) || other.p.b!==f.p.b) {
          blocked=true
          break
        }
        contacts.push(other)
      }
      if (!blocked) spots.set(key,{key,x,y,d:f.p.d,b:f.p.b,contacts})
    }
    return [...spots.values()]
  }
  function fits(c,spot) {
    return spot.contacts.every(({p,kind})=>{
      if (kind==='top') return c.r==='W' ||
        (p.c.r==='W' ? !p.call || p.call===c.s : c.s===p.c.s)
      if (p.c.r==='W' || p.c.r!==c.r) return false
      return kind==='side' ? number(c) : !number(c)
    })
  }
  function setup({mode='classic',count=2,deadline='own',noWild=false,rng=Math.random}={}) {
    const solo=mode==='solo', coop=mode==='coop', party=mode==='party'
    const [min,max]=({classic:[2,5],party:[6,10],solo:[1,1],coop:[1,4]})[mode]||[]
    if (!Number.isInteger(count) || !(count>=min && count<=max) || !['own','next'].includes(deadline))
      throw Error('Invalid table settings')
    const pile=deck(party?2:1,!(solo&&noWild))
    const g={mode,solo,coop,comp:!solo&&!coop,count,deadline,pile,total:pile.length,
      dealer:count-1,turn:0,dir:1,phase:'play',board:[],hands:Array.from({length:count},()=>[]),
      edge:party?{left:-44,right:44,top:-80,bottom:40}:{left:-22,right:22,top:-40,bottom:20},
      lock:0,blocks:[],newBlocks:[],missed:[],attack:null,chain:null,discard:[],pass:1,
      log:[],result:null}
    if (coop) {
      const roots=pile.splice(-4)
      shuffle(pile,rng)
      const positions=[[0,-2,0],[2,-2,1],[-1,1,4],[1,1,3]]
      positions.forEach(([x,y,d],b)=>g.board.push({x,y,d,b,c:roots[b]}))
      for (const p of g.board.slice()) g.board.push({...step(p,p.d),d:p.d,b:p.b,c:pile.pop()})
      g.edge.top=-30
      g.edge.bottom=30
      g.phase='draw'
    } else {
      shuffle(pile,rng)
      if (g.comp) {
        for (let round=0;round<(count%5===0?5:7);round++)
          for (const hand of g.hands) hand.push(pile.pop())
      }
      let c=pile.pop()
      if (solo) {
        // Reinsert below the next suited card so consecutive Wilds
        // cannot keep swapping places with an unlucky random source.
        let below=pile.length-1
        while(pile[below].r==='W') below--
        while (c.r==='W') {
          pile.splice(1+Math.floor(rng()*below),0,c)
          below++
          c=pile.pop()
        }
        g.phase='draw'
      } else {
        const skipped=[]
        while (!number(c)||c.r==='0') { skipped.push(c); c=pile.pop() }
        if (skipped.length) {
          pile.push(...skipped)
          shuffle(pile,rng)
        }
      }
      g.board.push({x:0,y:0,d:0,b:0,c})
    }
    return g
  }
  const top = a => a[a.length-1]
  const hand = g => g.hands[g.turn]
  const next = g => mod(g.turn+g.dir,g.count)
  const actor = g => g.phase==='gift' || (g.phase==='call' && g.resume==='gift') ? g.attack.from : g.turn
  function options(g) {
    const phase=g.phase
    if (g.result || !['play','counter','multi','draw'].includes(phase)) return []
    const cards=phase==='draw' ? (g.solo&&g.discard.length?[top(g.discard)]:[]) : hand(g)
    const spaces=surfaces(g), out=[]
    for (const c of cards) {
      if (g.comp && c.r==='W' && cards.length===1) continue
      if (phase==='counter' && c.r!==g.attack.r) continue
      for (const spot of spaces) {
        if (phase==='multi' && !spot.contacts.some(f=>f.i===g.chain && f.kind==='side')) continue
        if (fits(c,spot)) out.push({c,spot})
      }
    }
    return out
  }
  function finish(g,reason,winners=[]) {
    g.phase='over'
    g.result={reason,winners}
  }
  function note(g,msg,who=g.turn) { g.log.push({who,msg}) }
  function drawTo(g,who,n) {
    const h=g.hands[who]
    n=Math.min(g.pile.length,n)
    for (let i=0;i<n;i++) h.push(g.pile.pop())
    note(g,'drew '+n,who)
    if (!g.pile.length) {
      const min=Math.min(...g.hands.map(a=>a.length))
      finish(g,'empty',g.hands.flatMap((a,i)=>a.length===min?[i]:[]))
    }
  }
  // Between turns is a real challenge window, even on a shared screen.
  function end(g,extra=false) {
    g.chain=null
    g.blocks=g.newBlocks
    g.newBlocks=[]
    g.phase='between'
    g.upcoming=extra?g.turn:next(g)
  }
  function begin(g) {
    g.turn=g.upcoming
    g.missed=g.deadline==='next'?[]:g.missed.filter(i=>i!==g.turn)
    g.phase=g.attack?'counter':'play'
  }
  function settle(g,resume) {
    switch(resume) {
      case 'multi':
        g.phase='multi'
        if (!options(g).length) end(g)
        break
      case 'gift':
        if (!g.attack.left) { g.attack=null; g.phase='play' }
        else g.phase='gift'
        break
      default: end(g,resume==='ace')
    }
  }
  function afterCard(g,who,resume) {
    if (!g.hands[who].length) return finish(g,'out',[who])
    if (g.hands[who].length===1) {
      g.phase='call'
      g.resume=resume
      g.caller=who
    } else settle(g,resume)
  }
  function soloCheck(g) {
    g.phase='draw'
    if (g.board.length===g.total) finish(g,g.pass===1?'perfect':'complete')
    else if (!g.pile.length && !options(g).length) finish(g,'stuck')
  }
  // Held cards get priority on their owner's turn. Skip empty turns
  // automatically after the deck runs out, checking every seat once.
  function coopCheck(g) {
    for (let i=0;i<g.count;i++) {
      g.turn=next(g)
      g.phase='play'
      if (options(g).length) return
      if (g.pile.length) { g.phase='draw'; return }
    }
    finish(g,g.board.length===g.total?'complete':'stuck')
  }
  function place(g,a) {
    const move=options(g).find(m=>m.c.id===a.id && m.spot.key===a.key)
    if (!move) throw Error('Illegal placement')
    const {c,spot}=move
    const {x,y,d,b}=spot
    const p={x,y,d,b,c}
    if (c.r==='W') {
      if (!Number.isInteger(a.d) || a.d<0 || a.d>5 || a.d===d ||
          (g.comp && !suits.includes(a.s))) throw Error('Rotate and name a suit')
      p.d=a.d
      if (g.comp) p.call=a.s
      g.lock=g.board.length
    }
    if (g.phase==='draw') g.discard.pop()
    else hand(g).splice(hand(g).indexOf(c),1)
    g.board.push(p)
    note(g,(g.phase==='counter'?'countered with ':'played ')+label(c)+(p.call?' → '+p.call:''))
    if (g.solo) return soloCheck(g)
    if (g.coop) return coopCheck(g)
    if (c.r==='0') {
      g.newBlocks.push(g.board.length-1)
      if (g.count>2) g.dir*=-1
    }
    if ('JQK'.includes(c.r)) {
      g.attack={r:c.r,from:g.turn,n:(g.attack?.n||0)+(c.r==='K'?2:1)}
    }
    let resume=c.r==='A'?'ace':'end'
    if (number(c) && spot.contacts.some(f=>f.kind==='side')) {
      g.chain=g.board.length-1
      resume='multi'
    }
    afterCard(g,g.turn,resume)
  }
  function act(g,a) {
    const t=a.type, phase=g.phase
    if (phase==='over' && t==='retry' && g.solo && g.pass===1 && g.result.reason==='stuck') {
      g.pass++
      g.result=null
      g.pile=g.discard.reverse()
      g.discard=[]
      g.phase='draw'
      return
    }
    if (!g.result && t==='catch' && g.missed.includes(a.who)) {
      g.missed=g.missed.filter(i=>i!==a.who)
      note(g,'missed UH OH!',a.who)
      drawTo(g,a.who,3)
      return
    }
    if (t==='place') return place(g,a)
    if (phase==='between' && t==='begin') return begin(g)
    if (phase==='multi' && t==='stop') return end(g)
    if (phase==='call' && (t==='call'||t==='skip')) {
      if (t==='skip') g.missed.push(g.caller)
      else note(g,'called UH OH!',g.caller)
      return settle(g,g.resume)
    }
    if (phase==='counter' && t==='take') {
      if (g.attack.r==='Q') {
        g.attack.left=g.attack.n
        g.phase='gift'
      } else {
        drawTo(g,g.turn,g.attack.n)
        g.attack=null
        if (!g.result) g.phase='play'
      }
      return
    }
    if (phase==='gift' && t==='give') {
      const who=g.attack.from, h=g.hands[who], i=h.findIndex(c=>c.id===a.id)
      if (i<0) throw Error('Choose your own gift')
      hand(g).push(h.splice(i,1)[0])
      g.attack.left--
      note(g,'gave a card',who)
      return afterCard(g,who,'gift')
    }
    if (t==='draw' && g.pile.length) {
      if (phase==='play' && g.comp && !options(g).length) {
        drawTo(g,g.turn,1)
        if (!g.result) end(g)
        return
      }
      if (phase==='draw' && !g.comp) {
        const c=g.pile.pop()
        hand(g).push(c)
        note(g,'drew '+label(c))
        g.phase='play'
        if (!options(g).length) {
          if (g.solo) {
            g.discard.push(hand(g).pop())
            soloCheck(g)
          } else coopCheck(g)
        }
        return
      }
    }
    throw Error('Unavailable action: '+t+' during '+phase)
  }

  // The opponent consults its hand and the public table only.
  function bot(g,rng=Math.random) {
    const moves=options(g), h=g.hands[actor(g)]
    if (g.phase==='between') return {type:'begin'}
    if (g.phase==='call') return {type:rng()<0.92?'call':'skip'}
    if (g.phase==='gift') return {type:'give',id:(h.find(c=>c.r==='W')||h[0]).id}
    if (!moves.length) return {type:g.phase==='counter'?'take':'draw'}
    function score({c,spot}) {
      if (c.r==='W') return h.length===2?10:-1
      const pair=number(c)&&spot.contacts.some(f=>f.kind==='side')&&h.some(o=>o!==c&&o.r===c.r)
      return (pair?6:0)+({Q:5,A:4,K:3,J:2}[c.r]||0)+h.filter(o=>o.s===c.s).length/5
    }
    const {c,spot}=moves.sort((a,b)=>score(b)-score(a))[0]
    const a={type:'place',id:c.id,key:spot.key}
    if (c.r==='W') {
      a.s=h.find(o=>o.s)?.s||suits[0]
      const rotations=[1,-1,2,-2,3].map(i=>mod(spot.d+i))
      a.d=rotations.find(d=>{
        const p={x:spot.x,y:spot.y,d,b:spot.b,c}
        const sim={...g,lock:g.board.length,board:[...g.board,p]}
        return surfaces(sim).some(s=>s.contacts.some(f=>f.kind==='top'))
      })??rotations[0]
    }
    return a
  }
  return {suits,ranks,deck,setup,act,options,surfaces,fits,number,label,actor,dirs,step,bot}
})()
if (typeof module!=='undefined') module.exports=Staccs
