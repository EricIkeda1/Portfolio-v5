import { useRef, useState } from 'react'
import { useTranslation } from '../i18n/LanguageContext'

export default function ProjectImageZoom({src,alt,onError}:{src:string;alt:string;onError:()=>void}) {
  const {t}=useTranslation()
  const dialog=useRef<HTMLDialogElement>(null)
  const viewport=useRef<HTMLDivElement>(null)
  const trigger=useRef<HTMLButtonElement>(null)
  const [scale,setScale]=useState(1)
  const [size,setSize]=useState({width:0,height:0})
  const fit=()=>{
    setScale(1)
    viewport.current?.scrollTo(0,0)
  }
  const open=()=>{
    fit()
    dialog.current?.showModal()
    const area=viewport.current, img=area?.querySelector('img')
    if(area && img?.naturalWidth){const ratio=Math.min(area.clientWidth/img.naturalWidth,area.clientHeight/img.naturalHeight);setSize({width:img.naturalWidth*ratio,height:img.naturalHeight*ratio})}
  }
  const close=()=>{
    dialog.current?.close()
    trigger.current?.focus()
  }
  return <div className="pf-image-tools">
    <button ref={trigger} type="button" className="pf-image-open" onClick={open} aria-label={t('Ampliar imagem')+' — '+alt}>
      <img src={src} alt={alt} loading="lazy" decoding="async" onError={onError}/>
      <span>{t('Ampliar imagem')}</span>
    </button>
    <dialog ref={dialog} className="pf-image-viewer" aria-label={t('Imagem ampliada')+' — '+alt} onCancel={e=>{e.preventDefault();e.stopPropagation();close()}} onClick={e=>e.stopPropagation()}>
      <div className="pf-image-toolbar">
        <button type="button" onClick={()=>setScale(s=>Math.max(1,s-.5))} disabled={scale===1} aria-label={t('Diminuir zoom')}>−</button>
        <output aria-live="polite">{Math.round(scale*100)}%</output>
        <button type="button" onClick={()=>setScale(s=>Math.min(4,s+.5))} disabled={scale===4} aria-label={t('Aumentar zoom')}>+</button>
        <button type="button" onClick={fit}>{t('Ajustar')}</button>
        <button type="button" onClick={close}>{t('Fechar')}</button>
      </div>
      <div ref={viewport} className="pf-image-pan" tabIndex={0} aria-label={t('Role para explorar a imagem ampliada')}>
        <div style={{width:scale===1?'100%':size.width*scale,height:scale===1?'100%':size.height*scale,minWidth:'100%',minHeight:'100%'}}>
          <img src={src} alt={alt} draggable={false} style={scale===1?{width:'100%',height:'100%',objectFit:'contain'}:{width:size.width*scale,height:size.height*scale,maxWidth:'none',maxHeight:'none'}} onLoad={e=>{
            const img=e.currentTarget, area=viewport.current
            if(!area)return
            const ratio=Math.min(area.clientWidth/img.naturalWidth,area.clientHeight/img.naturalHeight)
            setSize({width:img.naturalWidth*ratio,height:img.naturalHeight*ratio})
          }}/>
        </div>
      </div>
    </dialog>
  </div>
}
