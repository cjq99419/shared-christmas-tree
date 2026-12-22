import QRCode from 'qrcode'

export async function makePoster({name,message,sender},link){
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1440
  const pen=canvas.getContext('2d')
  const sky=pen.createLinearGradient(0,0,1080,1320)
  sky.addColorStop(0,'#122e34');sky.addColorStop(.6,'#10262c');sky.addColorStop(1,'#071823')
  pen.fillStyle=sky;pen.fillRect(0,0,1080,1440)
  const glow=pen.createRadialGradient(770,570,0,770,570,460)
  glow.addColorStop(0,'#52887388');glow.addColorStop(1,'#234d4200')
  pen.fillStyle=glow;pen.fillRect(0,0,1080,1080)
  for(let index=1;index<130;index++){
    const left=(index*647)%1080,top=(index*index*29)%1110
    pen.fillStyle=index%3?'#cbd6be77':'#f4d9a5';pen.beginPath();pen.arc(left,top,index%3+1,0,2*Math.PI);pen.fill()
  }
  for(let layer=0;layer<5;layer++){
    const top=430+layer*52,span=40+layer*31
    pen.fillStyle=['#689882','#517f6d','#456e60','#3b6258','#31554c'][layer]
    pen.beginPath();pen.moveTo(780,top);pen.lineTo(780+span,top+95+layer*12);pen.quadraticCurveTo(780,top+145+layer*12,780-span,top+95+layer*12);pen.closePath();pen.fill()
  }
  function text(value,left,top,font,color){pen.font=font;pen.fillStyle=color;pen.fillText(value,left,top)}
  text('✦',758,447,'46px Georgia','#ffe0a0')
  text('CHRISTMAS POST   /   FOR YOU',78,98,'23px Georgia','#ead7b1')
  text('Merry',71,277,'italic 122px Georgia','#fff0ce')
  text('Christmas',71,400,'italic 128px Georgia','#e9c48e')
  function lines(value,maxWidth){
    const result=[];let line=''
    for(const char of Array.from(value||'')){
      if(line&&pen.measureText(line+char).width>maxWidth){result.push(line);line=''}
      line+=char
    }
    if(line)result.push(line)
    return result
  }
  const font='40px "PingFang SC",serif'
  pen.font=font
  const verses=lines(message,870)
  const baseline=1020-(verses.length-1)*60
  if(name){pen.font='29px sans-serif';lines(`致 ${name}`,860).forEach((line,index)=>text(line,80,baseline-72+index*34,'29px sans-serif','#e7c79a'))}
  verses.forEach((line,index)=>text(line,78,baseline+index*60,font,'#fff1d5'))
  if(sender){pen.font='27px sans-serif';lines(`—— ${sender}`,900).forEach((line,index)=>text(line,80,1080+index*33,'27px sans-serif','#ddceb4'))}
  pen.fillStyle='#f3e7ce';pen.fillRect(0,1150,1080,290)
  text('有一棵树，是送给你的。',78,1275,'41px "PingFang SC",serif','#173e38')
  text('长按识别二维码，拆开礼物',80,1340,'25px sans-serif','#41605a')
  const qr=document.createElement('canvas')
  await QRCode.toCanvas(qr,link,{errorCorrectionLevel:'M',margin:4,scale:5,color:{dark:'#112e28',light:'#ffffff'}})
  pen.imageSmoothingEnabled=false
  pen.drawImage(qr,770,1176,232,232)
  return canvas.toDataURL('image/png')
}
