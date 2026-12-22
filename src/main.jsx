import { useEffect, useRef, useState } from 'react'
import { createRoot } from 'react-dom/client'
import {
  Aperture, ArrowUpRight, Check, CircleHelp, Copy, Gift, ImagePlus, Images,
  Loader2, Mouse, Music2, Pause, PenLine, Share2, Snowflake, Sparkles, Trash2, X,
} from 'lucide-react'
import { dateCountdown } from './data'
import { defaultTrack, useSound } from './sound'
import { Intro } from './intro'
import { createShareLink, loadGift, loadGiftAudio } from './share'
import { BrandText } from './brand'
import { captionChars, captionLimit, photoCaption } from './caption'
import { randomWish } from './wishes'
import './styles.css'

const lite=new URLSearchParams(location.search).has('lite')||window.matchMedia('(max-width:759px)').matches
const giftMode=Boolean(new URLSearchParams(location.search).get('gift'))
const startMaking=!giftMode&&new URLSearchParams(location.search).get('make')==='1'
const initialSettings={
  particles:lite?1500:6000,boxes:lite?80:220,bells:lite?80:220,
  primary:'#ffd98a',accent:'#ff5964',box1:'#a02a41',box2:'#2d7561',bellColor:'#f2c14e',
}
let sceneModule
const loadScene=()=>sceneModule??=import('./scene')

function Countdown() {
  const [now,setNow]=useState(()=>new Date())
  useEffect(()=>{
    const timer=setInterval(()=>setNow(new Date()),1000)
    return ()=>clearInterval(timer)
  },[])
  const {festive,values}=dateCountdown(now)
  return <div className="countdown" aria-label="圣诞倒计时">
    <div className="countdown-label"><span/>{festive?'今天是圣诞节':'距离圣诞节'}<span/></div>
    <div className="countdown-digits">
      {values.map((value,index)=><div className="countdown-unit" key={index}>
        <strong>{String(value).padStart(2,'0')}</strong><span>{['天','时','分','秒'][index]}</span>
      </div>)}
    </div>
  </div>
}

function FileButton({ accept, multiple, onFiles, children, className='' }) {
  const input=useRef(null)
  return <>
    <button type="button" className={'secondary '+className} onClick={()=>input.current?.click()}>{children}</button>
    <input tabIndex={-1} hidden type="file" ref={input} accept={accept} multiple={multiple} onChange={event=>{
      onFiles(Array.from(event.target.files??[]))
      event.target.value=''
    }}/>
  </>
}

function Panel({title,close,children}) {
  const ref=useRef(null)
  useEffect(()=>{
    const dialog=ref.current
    if(!dialog.open)dialog.showModal()
    return ()=>{if(dialog.open)dialog.close()}
  },[])
  return <dialog className="panel" ref={ref} aria-labelledby="panel-title"
    onCancel={event=>{event.preventDefault();close()}}
    onClick={event=>{if(event.target===event.currentTarget)close()}}>
    <div className="panel-inner">
      <header className="panel-heading">
        <div><small className="card-kicker">SHARED CHRISTMAS TREE</small><h2 id="panel-title">{title}</h2></div>
        <button type="button" className="icon-button" aria-label="关闭面板" onClick={close}><X size={19}/></button>
      </header>
      <div className="panel-content">{children}</div>
    </div>
  </dialog>
}

function BlessingForm({photos,onReady,children}) {
  const [draftName,setDraftName]=useState('')
  const [draftSender,setDraftSender]=useState('')
  const [draftMessage,setDraftMessage]=useState(()=>randomWish())
  const [card,setCard]=useState(null)
  const [busy,setBusy]=useState(false)
  const [progress,setProgress]=useState('')
  const [notice,setNotice]=useState('')
  const field=useRef(null)
  const mounted=useRef(true)
  useEffect(()=>{mounted.current=true;return ()=>{mounted.current=false}},[])
  useEffect(()=>{if(matchMedia('(pointer:fine)').matches)field.current?.focus()},[])
  const nextName=()=>draftName.trim().replace(/\s+/g,' ')
  const nextMessage=()=>draftMessage.trim().replace(/\s+/g,' ')||'愿今夜的星光，落在你身旁。'
  const blessing={name:nextName(),sender:draftSender.trim().replace(/\s+/g,' '),message:nextMessage()}
  async function generate() {
    setBusy(true); setNotice('')
    try {
      const {makePoster}=await import('./poster')
      const result=await createShareLink({
        ...blessing,removed:[],photos,
        onProgress:(index,total)=>setProgress(`正在压缩照片 ${index}/${total}`),
        onAudioProgress:message=>setProgress(message),
      })
      const image=await makePoster(blessing,result.url)
      if(!mounted.current)return
      setCard({image,message:blessing.message})
      onReady(blessing.name?`给${blessing.name}的贺卡`:'你的圣诞贺卡')
      setProgress('')
    } catch(error) {
      const messages={
        unavailable:'分享服务暂时不可用，请稍后再试。',
        network:'网络连接失败，请稍后重试。',
        'photo-too-large':'有照片体积过大，请换一张再试。',
        'too-large':'照片总大小超出限制，请减少照片数量。',
        'audio-too-large':'音乐文件超过 5MB，无法同步。请换一首更小的文件。',
        'audio-failed':'音乐上传失败，链接未生成，请重试。',
        failed:'生成失败，请稍后重试。',
      }
      setNotice(messages[error.message]||'生成失败，请稍后重试。')
      setProgress('')
    } finally {
      setBusy(false)
    }
  }
  if(card)return <section className="saved-card">
    <img src={card.image} alt={`圣诞贺卡：${card.message}`} tabIndex={0} aria-describedby="save-instruction"/>
    <p id="save-instruction" role="status"><span className="touch-save">长按图片，保存到手机。</span><span className="mouse-save">右键点击图片，选择「图片另存为」。</span></p>
  </section>
  return <div className="blessing-form">
    <section className="panel-section">
      <div className="gift-names"><div><h3><label htmlFor="gift-to">送给谁</label></h3>
      <input id="gift-to" ref={field} className="text-field" value={draftName} maxLength={24}
        placeholder="对方的昵称" autoComplete="off" onChange={event=>setDraftName(event.target.value)}/>
      </div><div><h3><label htmlFor="gift-from">你的署名</label></h3>
      <input id="gift-from" className="text-field" value={draftSender} maxLength={24}
        placeholder="你的昵称" onChange={event=>setDraftSender(event.target.value)}/>
      </div></div><div className="wish-tools"><h3><label htmlFor="gift-wish">想说的话</label></h3>
        <button type="button" onClick={()=>setDraftMessage(randomWish)}><Sparkles size={14}/>随机换一句</button></div>
      <textarea id="gift-wish" className="text-field" value={draftMessage} maxLength={60} rows={3}
        placeholder="写下想对朋友说的话" onChange={event=>setDraftMessage(event.target.value)}/>
      {children}
    </section>
    <section className="panel-section">
      <p className="share-hint">生成贺卡会上传祝福和所选照片。收到图片的人可在 30 天内扫码拆开礼物。</p>
      <button type="button" className="primary share-generate" onClick={generate} disabled={busy}>
        {busy?<Loader2 className="share-spin" size={16}/>:<Gift size={16}/>}{busy?'正在制作贺卡…':'保存贺卡'}
      </button>
      {progress&&<p className="notice">{progress}</p>}
      {notice&&<p className="notice">{notice}</p>}
    </section>
  </div>
}

function CaptionField({item,onEdit}) {
  const [composing,setComposing]=useState(null)
  const text=composing??item.caption??''
  return <label className="photo-caption">
    <span>照片寄语 <small>{captionChars(text).length}/{captionLimit}</small></span>
    <input className="text-field" value={text} placeholder="留一句话（选填）"
      onCompositionStart={event=>setComposing(event.currentTarget.value)}
      onCompositionEnd={event=>{setComposing(null);onEdit(item,photoCaption(event.currentTarget.value))}}
      onChange={event=>{if(event.nativeEvent.isComposing)setComposing(event.target.value)
        else onEdit(item,photoCaption(event.target.value))}}/>
  </label>
}
function Gallery({items,upload,remove,editCaption,notice,readOnly,compact=false}) {
  return <div className="gallery-panel">
    {!compact&&<p>{readOnly?'这是好友分享的相册，照片不会保存到你的浏览器。':'每张上传的照片都可以写一句寄语，最多 10 个字。'}</p>}
    {!readOnly&&<FileButton accept="image/jpeg,image/png,image/webp" multiple onFiles={upload}><ImagePlus size={16}/> 上传照片</FileButton>}
    {notice&&<p className="notice" role="status">{notice}</p>}
    <div className="gallery-grid">
      {items.map(item=><figure className="gallery-card" key={item.id}><div className="gallery-tile">
        <img src={item.url} alt={item.name} loading="lazy"/>
        {!readOnly&&<button type="button" className="remove-photo" aria-label={'删除 '+item.name} onClick={()=>remove(item)}><Trash2 size={15}/></button>}
      </div>{readOnly?(item.caption&&<figcaption>{item.caption}</figcaption>)
        :!item.default&&<CaptionField item={item} onEdit={editCaption}/>}</figure>)}
    </div>
    {!compact&&!items.length&&<p className="gallery-empty">相册里还没有照片。</p>}
  </div>
}

function Help() {
  return <div className="help-list">
    <p><Mouse size={19}/><span><strong>旋转和缩放</strong>拖动画面旋转，滚轮或双指缩放。</span></p>
    <p><Sparkles size={19}/><span><strong>星光绽放</strong>按住画面让星光散开，松手后回到树上。</span></p>
    <p><Images size={19}/><span><strong>查看照片</strong>鼠标停在相框上即可放大，移到空白处收起。触屏轻点相框查看，再点一次收起。</span></p>
  </div>
}

function App() {
  const [intro,setIntro]=useState(giftMode)
  const [revealing,setRevealing]=useState(!giftMode)
  const [panelTitle,setPanelTitle]=useState('写一张圣诞卡')
  const [panel,setPanel]=useState(startMaking?'name':null)
  const [status,setStatus]=useState('idle')
  const [error,setError]=useState(false)
  const [focusedPhoto,setFocusedPhoto]=useState(null)
  const [uploads,setUploads]=useState([])
  const [notice,setNotice]=useState('')
  const [gift,setGift]=useState(null)
  const [giftState,setGiftState]=useState('idle')
  const view=useRef(null), world=useRef(null), audio=useRef(0), photoUrls=useRef(new Set())
  const draftSession=useRef(0)
  const visible=useRef(revealing)
  visible.current=revealing
  const sound=useSound(audio)
  const giftActive=Boolean(gift)
  const displayName=gift?.name||''
  const displayMessage=gift?.message||''
  const photos=giftMode?(gift?.photos??[]):uploads
  const focusedCaption=photos.find(photo=>photo.id===focusedPhoto)?.caption
  const sceneSettings=useRef(null)
  sceneSettings.current={photos}

  useEffect(()=>{
    const restored=event=>{if(event.persisted&&!giftMode)location.reload()}
    window.addEventListener('pageshow',restored)
    return ()=>{
      window.removeEventListener('pageshow',restored)
      draftSession.current++
      for(const url of photoUrls.current)URL.revokeObjectURL(url)
      photoUrls.current.clear()
    }
  },[])

  useEffect(()=>{
    let cancelled=false
    loadScene().then(({createWorld})=>{
      if(cancelled)return
      const latest=sceneSettings.current
      world.current=createWorld(view.current,{lite,config:initialSettings,audio,onStatus:setStatus,onPhoto:setFocusedPhoto,visible})
      world.current.photos(latest.photos)
    }).catch(error=>{
      if(cancelled)return
      console.error(error)
      setError(true)
    })
    return ()=>{cancelled=true;world.current?.dispose();world.current=null}
  },[])
  useEffect(()=>{
    const id=new URLSearchParams(location.search).get('gift')
    if(!id)return
    let cancelled=false
    setGiftState('loading')
    loadGift(id).then(data=>{
      if(cancelled)return
      setGift({
        name:data.name||'',
        sender:typeof data.sender==='string'?data.sender:'',
        message:data.message||'愿今夜的星光，落在你身旁。',
        removed:Array.isArray(data.removed)?data.removed:[],
        photos:(data.photos||[]).map((photo,index)=>({
          id:'gift-'+index,name:photo.name||'照片',url:photo.data,caption:photoCaption(photo.caption),gift:true,
        })),
      })
      setGiftState('ready')
      if(data.hasAudio) {
        loadGiftAudio(id).then(blob=>{
          if(cancelled)return
          const url=URL.createObjectURL(blob)
          sound.setSource(url,data.audioName||'好友分享的音乐')
        }).catch(()=>{})
      }
    }).catch(error=>{
      if(cancelled)return
      setGiftState(error.message==='expired'?'expired':'error')
    })
    return ()=>{cancelled=true}
  },[])
  useEffect(()=>{world.current?.photos(photos)},[uploads,gift])

  async function uploadPhotos(files) {
    const session=draftSession.current
    const valid=files.filter(file=>['image/jpeg','image/png','image/webp'].includes(file.type)
      ||(!file.type&&/\.(jpe?g|png|webp)$/i.test(file.name)))
    if(!valid.length){if(files.length)setNotice('请选择 JPG、PNG 或 WEBP 格式的照片。');return}
    const results=await Promise.all(valid.map(async file=>{
      const preview=URL.createObjectURL(file)
      try{
        const image=new Image()
        image.src=preview
        await image.decode()
      }catch{
        URL.revokeObjectURL(preview)
        return null
      }
      const record={id:crypto.randomUUID?.()??Date.now()+'-'+Math.random().toString(36).slice(2),name:file.name,blob:file}
      if(session!==draftSession.current){URL.revokeObjectURL(preview);return null}
      photoUrls.current.add(preview)
      return {...record,url:preview}
    }))
    if(session!==draftSession.current)return
    const pictures=results.filter(Boolean)
    setUploads(current=>[...current,...pictures])
    setNotice(pictures.length!==files.length?'部分文件无法作为照片读取。':'')
  }
  function editCaption(item,caption) {
    setUploads(current=>current.map(photo=>photo.id===item.id?{...photo,caption}:photo))
  }
  function deletePhoto(item) {
    setUploads(current=>current.filter(photo=>photo.id!==item.id))
    photoUrls.current.delete(item.url)
    URL.revokeObjectURL(item.url)
  }
  function closeMaker() {
    draftSession.current++
    for(const url of photoUrls.current)URL.revokeObjectURL(url)
    photoUrls.current.clear()
    setUploads([]);setNotice('');setPanel(null);setPanelTitle('写一张圣诞卡')
  }
  const statusLabel={idle:'静待星光',burst:'绽放',hover:'悬停'}[status]
  return <div className="app" data-recipient={giftMode} data-lite={lite} onPointerDownCapture={event=>{
    if(!event.target.closest('[data-sound-toggle]'))sound.unlock()
  }}>
    <audio ref={sound.element} src={defaultTrack} crossOrigin="anonymous" preload="auto" loop/>
    <div className="world" ref={view}/>
    {revealing&&<>
      <div className="scene-shade" aria-hidden="true"/>
      <header className="topbar">
        <div className="brand"><div className="brand-icon"><Snowflake size={23} strokeWidth={1.35}/></div><BrandText creator={!giftMode}/></div>
        {!giftMode&&<div className="header-actions">
          <div className="status" data-active={status!=='idle'} aria-live="polite">
            <span className="status-dot"/><span>圣诞树</span><i/><span>{statusLabel}</span>
          </div>
        </div>}
      </header>
      <main className="hero">
        <div className="hero-copy">
          {giftState==='loading'&&<p className="gift-badge">正在加载好友的祝福…</p>}
          {giftState==='error'&&<p className="gift-badge is-error">分享链接已失效或不存在</p>}
          {giftState==='expired'&&<p className="gift-badge is-error">这份分享已过期</p>}
          {giftMode?(giftActive&&<div className="gift-letter">
            <span lang="en">Christmas post</span>
            <h1>{displayName?`${displayName}，`:null}{displayMessage}</h1>
            {gift.sender&&<p>—— {gift.sender}</p>}
          </div>):<><h1 lang="en">Merry <em>Christmas</em></h1><div className="hero-actions"><Countdown/></div></>}
        </div>
      </main>
      <div className="gift-bottom">
        {focusedCaption&&<p className="frame-caption">{focusedCaption}</p>}
        <button type="button" className="gift-cta" onClick={()=>giftMode?location.assign(location.pathname+'?make=1'):setPanel('name')}>
          <Gift size={19}/>{giftMode?'我也要做一棵':'制作我的礼物'}<ArrowUpRight size={17}/>
        </button>
      </div>
      {error&&<div className="world-error" role="alert"><Aperture size={21}/> 当前设备无法打开 3D 场景。请检查浏览器的 WebGL 支持。<a href="?lite">试用轻量模式</a></div>}
      {panel&&<Panel key={panel} title={panelTitle} close={closeMaker}>
        {panel==='name'&&<BlessingForm photos={uploads} onReady={setPanelTitle}>
          <h3 className="field-title">附上照片 <small>选填</small></h3>
          <Gallery compact items={uploads} upload={uploadPhotos} remove={deletePhoto} editCaption={editCaption} notice={notice}/>
        </BlessingForm>}
      </Panel>}
    </>}
    {intro&&<Intro onUnlock={sound.unlock} onReveal={()=>setRevealing(true)} onFinish={()=>setIntro(false)}/>}
  </div>
}
createRoot(document.getElementById('root')).render(<App/>)
