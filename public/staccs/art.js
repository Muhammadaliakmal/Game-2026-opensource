'use strict'
const Art=(()=>{
  // Pixel masks are drawn in face-local coordinates and projected onto the cube.
  const masks={
    '0':'11111/10011/10101/11001/11111','1':'010/110/010/010/111',
    '2':'11111/00001/11111/10000/11111','3':'11111/00001/01111/00001/11111',
    '4':'10010/10010/11111/00010/00010','5':'11111/10000/11111/00001/11111',
    '6':'11111/10000/11111/10001/11111','7':'11111/00001/00010/00100/00100',
    '8':'11111/10001/11111/10001/11111','9':'11111/10001/11111/00001/11111',
    J:'01111/00010/00010/10010/11110',Q:'11110/10010/10010/11110/00001',
    K:'10011/10110/11100/10110/10011',A:'11111/10001/11111/10001/10001',
    S:'011111/111111/110000/011110/000011/111111/111110',
    T:'111111/111111/001100/001100/001100/001100/001100',
    C:'011111/111111/110000/110000/110000/111111/011111',
    '♠':'00000100000/00001110000/00011111000/00111111100/01111111110/11111111111/11111111111/11111111111/01111111110/00000100000/00001110000/00111111100',
    '♥':'0011100011100/0111110111110/1111111111111/1111111111111/1111111111111/1111111111111/0111111111110/0011111111100/0001111111000/0000111110000/0000011100000/0000001000000',
    '♣':'00001110000/00011111000/00011111000/00011111000/01101110110/11111111111/11111111111/11111111111/01110101110/00000100000/00001110000/00111111100',
    '♦':'00000100000/00001110000/00011111000/00111111100/01111111110/11111111111/01111111110/00111111100/00011111000/00001110000/00000100000',
    logo:'000111000/001111100/011111110/111111111/111111111/111111111/011111110/000111000/001111100'
  }
  const group=(transform,content)=>'<g transform="'+transform+'">'+content+'</g>'
  const rect=(x,y,w,h,col)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="'+col+'"/>'
  const path=(d,col)=>'<path d="'+d+'" fill="'+col+'"/>'
  function pixels(key,x,y,w,h,color,depth=0,shadow,shine) {
    if(key==='10')return pixels('1',x,y,w*.31,h,color,depth,shadow,shine)+pixels('0',x+w*.4,y,w*.6,h,color,depth,shadow,shine)
    const rows=masks[key].split('/'),dx=w/rows[0].length,dy=h/rows.length
    let commands=''
    rows.forEach((row,i)=>{
      for(const m of row.matchAll(/1+/g))
        commands+='M'+(x+m.index*dx)+' '+(y+i*dy)+'h'+(m[0].length*dx+.08)+'v'+(dy+.1)+'h-'+(m[0].length*dx+.08)+'Z'
    })
    let out=''
    if(depth) {
      out+=group('translate(0 7)',path(commands,'#0002'))
      for(let n=4;n>0;n--)out+=group('translate('+depth*n/4+' '+(-n*.95)+')',path(commands,shadow))
      out+=group('translate(0 -1.1)',path(commands,shine))
    }
    return out+path(commands,color)
  }
  function logo() {
    let x=0, s=''
    for(const key of ['S','T','logo','C','C','S']) {
      const w=key==='logo'?36:30
      s+=pixels(key,x,key==='logo'?0:5,w,key==='logo'?36:30,'white')
      if(key==='logo')s+=rect(x+12,13,4,4,'#1352ad')+rect(x+20,13,4,4,'#1352ad')+rect(x+12,21,12,3,'#1352ad')
      x+=w+4
    }
    return '<svg viewBox="0 0 206 40" role="img" aria-label="STACCS">'+s+'</svg>'
  }
  const planes=['matrix(.8660254 .5 -.8660254 .5 0 -100)','matrix(.8660254 -.5 0 1 0 0)','matrix(.8660254 .5 0 1 -86.60254 -50)']
  function plane(i,content) {return group(planes[i],content)}
  const red='#ef1236',ink='#131319',blue='#15459e'
  function mascot(tongue=true) {
    return [10,53].map((x,i)=>rect(x,16,37,30,'white')+rect(x+6,11,26,40,'white')+rect(x+22-i*15,27,7,13,'#101320')).join('')+
      rect(12,60,76,19,'#10388f')+rect(20,62,60,5,'white')+rect(20,76,60,9,'#10388f')+
      (tongue?rect(34,75,32,14,red)+rect(29,83,42,7,'white'):rect(27,76,46,6,'white'))
  }
  function crown(king,color) {
    return '<ellipse cx="50" cy="61" rx="29" ry="24" fill="#ffcb20"/>'+
      (king?'<circle cx="50" cy="42" r="28" fill="'+color+'"/>':'')+
      path('M19 34L38 45L50 19L64 45L82 34L76 70Q50 55 24 70Z','#ffae00')+
      path('M23 41L38 50L50 30L62 50L78 41L73 64Q50 53 27 64Z','#ffdf36')+
      path('M46 49L50 42L54 49L50 56Z',color)
  }
  function special(r,color) {
    if(r==='J')return '<ellipse cx="54" cy="63" rx="37" ry="17" fill="'+color+'"/><path d="M20 60A30 30 0 1 1 80 60Q50 76 20 60" fill="'+color+'" stroke="#fff5" stroke-width="2"/>'+path('M24 57Q29 35 44 34Q31 46 32 59Z','white')+path('M20 60Q49 70 79 60Q65 86 20 60','#0003')
    if(r==='A')return group('translate(50 47) scale(.32)',cube({r:'A',s:'♠'},false,true))
    return crown(r==='K',color)
  }
  function expression(r,color) {
    let eyes=rect(28,32,6,15,ink)+rect(62,32,6,15,ink)
    if(r==='K')eyes+=path('M21 21L41 30V36L21 27ZM56 30L76 21V27L56 36Z',ink)
    const mouth=r==='K'?path('M14 68H23V62H35V57H63V62H75V68H84V77H68V73H30V77H14Z',color):
      rect(21,63,54,5,ink)+rect(16,58,5,6,ink)+rect(75,58,5,6,ink)+
      (r==='Q'?rect(39,60,20,9,red):rect(38,74,19,4,ink))
    return eyes+mouth+(r==='Q'?rect(18,49,10,4,red)+rect(71,49,10,4,red):'')
  }
  function cube(c,back=false,mini=false) {
    const {r,s}=c
    const wild=r==='W',hot=s==='♥'||s==='♦',color=hot?red:ink
    const letter='JQKA'.includes(r)
    let top='',side='',face=''
    if (wild || back) {
      if (back) {
        side=mascot()
        face=path('M5 8H91V90H89V10H5Z','#3cb9f6')
      } else {
        face=mascot()
        side=pixels('J',8,10,36,32,'#206cca',-4,blue,'#6bccff')+pixels('K',54,10,36,32,'#206cca',-4,blue,'#6bccff')+pixels('Q',8,55,36,32,'#206cca',-4,blue,'#6bccff')+pixels('A',54,55,36,32,'#206cca',-4,blue,'#6bccff')
        top=Staccs.suits.map((k,i)=>pixels(k,19+35*(i%2),19+35*Math.floor(i/2),27,27,'#4ec4fa')).join('')
      }
      return plane(0,rect(0,0,100,100,'#36acf0')+path('M9 89V9H90V12H12V89Z','#1679cd')+top)+
        plane(2,rect(0,0,100,100,'#1546a6')+face)+plane(1,rect(0,0,100,100,'#2a8ae5')+side)
    }
    top=path('M8 82V8H92V10H10V82Z','#dfdfe1')+pixels(s,6,85,11,11,hot?'#f15a64':'#777')
    if(!letter && r!=='0') top+=pixels(s,18,18,66,66,hot?'#fbe0e0':'#e8e8e8')
    side=path('M9 89V9H90V11H11V89Z','white')+pixels(s,6,82,13,14,color)+
      pixels(r,23,18,65,64,hot?red:'#414143',-5,hot?'#aa0017':'#121215',hot?'#ff8288':'#a7a7a7')
    face=pixels(r,7,9,r==='10'?15:10,14,color)
    if(letter) face+=expression(r,color)
    else {
      face+=pixels(s,16,23,66,65,hot?'#bd0015':'#060607',5,hot?'#ef2735':'#4e4e50',hot?'#ff7d81':'#999')+
        group('translate(0 0)',rect(38,47,5,6,hot?'#f34448':'#555')+rect(55,47,5,6,hot?'#f34448':'#555')+rect(38,60,22,5,hot?'#f34448':'#555'))
    }
    if ((letter||r==='0') && !mini) {
      const effect=({A:'1up',J:'+1',Q:'➜',K:'+2',0:'⇄'})[r]
      face+='<circle cx="86" cy="17" r="14" fill="white"/><text x="86" y="22" text-anchor="middle" font-family="Arial" font-weight="900" font-size="14" fill="'+color+'">'+effect+'</text>'
    }
    return plane(0,rect(0,0,100,100,'#fff')+top)+
      plane(2,rect(0,0,100,100,'#ceced0')+face)+plane(1,rect(0,0,100,100,'#e8e8e9')+side)+
      (letter&&!mini?group('translate(-50 -103)',special(r,color)):r==='0'?plane(0,pixels('0',20,20,60,60,color,4,'#555','#ccc')):'')+
      '<path d="M0 -100L86.603 -50V50L0 100L-86.603 50V-50Z" fill="none" stroke="white" stroke-width="1"/>'
  }
  function svg(c,back=false,d=0) {
    return '<svg viewBox="-88 -101 176 202" aria-hidden="true">'+group('rotate('+d*60+')',cube(c,back))+'</svg>'
  }
  function pile(n) {
    const height=Math.min(44,Math.ceil(n/2)*2)
    let s=''
    for(let i=height;i>0;i-=3)s+=group('translate(0 '+i+')',path('M-86.6 0H86.6V50L0 100L-86.6 50Z',blue)+path('M-86.6 47L0 97L86.6 47V49L0 99L-86.6 49Z','#2874c8'))
    return '<svg viewBox="-90 -105 180 252" aria-hidden="true">'+s+cube({},true)+'</svg>'
  }
  return {svg,cube,logo,group,plane,pile}
})()
