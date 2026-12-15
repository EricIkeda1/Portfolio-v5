import { useEffect, useRef, useState } from 'react'
import { PortfolioContentProvider, usePortfolioContent } from './context/PortfolioContentContext'
import { LanguageSelector, useTranslation } from './i18n/LanguageContext'
import ProtectedLogo from './components/ProtectedLogo'
import ProjectImageZoom from './components/ProjectImageZoom'
import ProjectCarousel from './components/ProjectCarousel'
import DeveloperRoles from './components/DeveloperRoles'
import PortfolioJourney from './components/PortfolioJourney'
import PortfolioRating from './components/PortfolioRating'
import ContactForm from './components/ContactForm'
import ScrollProgress from './components/ScrollProgress'
import type { PortfolioCertificate, PortfolioProject } from './lib/portfolio'
import './portfolio-home.css'
import { usePortfolioMotion } from './usePortfolioMotion'

type PreviewAsset = { image_url: string; kind?: string; label?: string }
const imageRequests = new Map<string, Promise<PreviewAsset | null>>()
const stack = [['React','react'],['TypeScript','typescript'],['Flutter','flutter'],['Node.js','nodejs'],['PostgreSQL','postgresql'],['Django','django'],['Python','python'],['HTML','html5'],['CSS','css3'],['WordPress','wordpress']]
const versions = ['https://ericikedaportfolio.vercel.app/','https://ericyikedaportfolio.vercel.app/','https://ericyikedaportfolio32.vercel.app/','https://ericyikedaportfolio4.vercel.app/', '#inicio']
function ThemeIcon({ dark }: { dark: boolean }) { return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">{dark ? <><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></> : <path d="M20 15.5A8.5 8.5 0 0 1 8.5 4 8.5 8.5 0 1 0 20 15.5Z"/>}</svg> }
function WebShopPreview() {
  const { t } = useTranslation()
  const viewport = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0)
  useEffect(() => {
    const element = viewport.current
    if (!element) return
    const resize = () => setScale(element.clientWidth / 1200)
    resize()
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return <div className="pf-browser pf-webshop">
    <div className="pf-browser-bar"><i/><i/><i/><span>webshopeyi.vercel.app</span></div>
    <div ref={viewport} className="pf-live-preview">
      {scale > 0 && <iframe src="https://webshopeyi.vercel.app/?portfolioPreview=1" title="WebShop — site real" width="1200" height="675" tabIndex={-1} style={{ zoom: scale }} referrerPolicy="strict-origin-when-cross-origin"/>}
      <a href="https://webshopeyi.vercel.app/" target="_blank" rel="noopener noreferrer" aria-label={t('Abrir WebShop')}><span>{t('Abrir WebShop')}</span></a>
    </div>
  </div>
}

function ProjectDetailsMedia({ project }: { project: PortfolioProject }) {
  const { t } = useTranslation()
  const track = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [page, setPage] = useState(0)
  const [failed, setFailed] = useState(false)
  const hasGallery = /github\.com\/EricIkeda1\/Eng2025(?:\.git)?\/?$/i.test(project.github || '')
  const hasDemo = /github\.com\/EricIkeda1\/Temperlights-Mobile\/?$/i.test(project.github || '')
  const demoUrl = '/project-previews/temperlights-demo.mp4'
  const move = (index: number) => {
    track.current?.scrollTo({left:index * track.current.clientWidth,behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'})
  }
  if (!hasDemo && !hasGallery) return <ProjectPreview expandable project={project}/>
  return <div className="pf-detail-media">
    <div className="pf-detail-media-track" ref={track} role="region" aria-label={t('Imagens e vídeo do projeto')} onScroll={()=>{
      const element=track.current
      if(!element)return
      const next=Math.round(element.scrollLeft / element.clientWidth)
      setPage(next)
      if(next===0)video.current?.pause()
    }}>
      <div className="pf-detail-media-slide"><ProjectPreview expandable project={hasGallery ? {...project, image_url: '/project-previews/eng2025-inicio.jpg'} : project}/></div>
      {hasGallery ? <div className="pf-detail-media-slide"><ProjectPreview expandable project={{...project, image_url: '/project-previews/eng2025-graficos.jpg'}}/></div> : <div className="pf-detail-media-slide pf-detail-video">
        <video ref={video} controls playsInline preload="none" poster="/project-previews/temperlights.jpg" aria-label={t('Demonstração do Temperlights')} onError={()=>setFailed(true)}>
          <source src={demoUrl} type="video/mp4"/>
        </video>
        {failed&&<a href={demoUrl} target="_blank" rel="noreferrer">{t('Abrir vídeo de demonstração')}</a>}
      </div>}
    </div>
    <div className="pf-detail-media-controls" aria-label={t('Selecionar mídia')}>
      <button type="button" aria-pressed={page===0} onClick={()=>move(0)}>{t(hasGallery ? 'Início' : 'Imagem')}</button>
      <button type="button" aria-pressed={page===1} onClick={()=>move(1)}>{t(hasGallery ? 'Gráficos' : 'Vídeo de demonstração')}</button>
    </div>
    <p className="pf-detail-media-hint">{t('Deslize para o lado para ver a demonstração.')}</p>
  </div>
}

function ProjectPreview({ project, expandable = false }: { project: PortfolioProject; expandable?: boolean }) {
  const { t } = useTranslation()
  const [broken, setBroken] = useState(false)
  const [discovered, setDiscovered] = useState<PreviewAsset | null>(null)
  const preview = useRef<HTMLDivElement>(null)
  useEffect(()=>{
    setDiscovered(null)
    if(project.image_url || !preview.current)return
    let active=true
    const key=String(project.id)+':'+project.github
    const load=()=>{
      if(!imageRequests.has(key))imageRequests.set(key,Promise.all(['/project-previews/manifest.json','/project-previews/source-manifest.json'].map(url=>fetch(url).then(r=>r.ok?r.json():{}).catch(()=>({})))).then(async manifests=>{
          const manifest=Object.assign({},...manifests)
          const repo=project.github.replace('https://github.com/','').replace(/\.git$|\/$/g,'').toLowerCase()
          if(manifest[repo]?.image_url)return manifest[repo]
          const response=await fetch(`/api/content?view=project-image&id=${encodeURIComponent(project.id)}`)
          if(!response.ok)return null
          const payload=await response.json()
          return payload.image_url ? {image_url:payload.image_url} : null
        }).catch(()=>null))
      void imageRequests.get(key)!.then(url=>{if(active)setDiscovered(url)})
    }
    if(!('IntersectionObserver' in window)){load();return()=>{active=false}}
    const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){load();observer.disconnect()}},{rootMargin:'250px'})
    observer.observe(preview.current)
    return()=>{active=false;observer.disconnect()}
  },[project.id,project.github,project.image_url])
  useEffect(()=>setBroken(false),[project.image_url])
  if ((project.image_url || discovered) && !broken) return <div className={`pf-real-preview ${/\/Eng2025(?:\.git)?\/?$/i.test(project.github) ? 'pf-preview-full' : ''} ${discovered?.kind==='document' ? 'pf-real-document' : /mobile|flutter|ademicon|temperlights/i.test(`${project.type} ${project.name}`) ? 'pf-real-mobile' : ''}`}><div className="pf-preview-chrome" aria-hidden="true"><i/><i/><i/><span>{project.name}</span></div>{expandable ? <ProjectImageZoom src={project.image_url || discovered!.image_url} alt={project.name} onError={()=>setBroken(true)}/> : <img src={project.image_url || discovered!.image_url} alt={`${project.name} — captura real do projeto`} loading="lazy" decoding="async" onError={()=>setBroken(true)}/>}{discovered?.label&&<small className="pf-preview-source">{discovered.label}</small>}</div>
  return <div ref={preview} className="pf-preview-empty"><svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="5" y="8" width="38" height="27" rx="3"/><path d="M17 41h14M24 35v6M17 18l-5 4 5 4m14-8 5 4-5 4"/></svg><strong>{project.name}</strong><span>{t('Prévia real ainda não disponível')}</span><small>{t('Clique para conhecer o projeto')}</small></div>
}

function AnimatedNumber({ value }: { value: number | undefined }) {
  const element = useRef<HTMLElement>(null)
  const [display, setDisplay] = useState<number | undefined>(undefined)
  useEffect(() => {
    if (value === undefined) return
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let timer: ReturnType<typeof setTimeout> | undefined
    let current = 0, started = false
    const tick = () => {
      current = Math.min(value, current + 1)
      setDisplay(current)
      if (current < value) timer = setTimeout(tick, Math.max(16, Math.min(65, 1800 / Math.max(1, value))))
    }
    const start = () => {
      if (started) return
      started = true
      if (reduced.matches) setDisplay(value)
      else { setDisplay(0); tick() }
    }
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { start(); observer.disconnect() }
    }, { threshold: .5 })
    if (element.current) observer.observe(element.current)
    const stop = () => { if(reduced.matches){clearTimeout(timer);setDisplay(value)} }
    reduced.addEventListener('change', stop)
    return () => { clearTimeout(timer); observer.disconnect(); reduced.removeEventListener('change', stop) }
  }, [value])
  return <strong ref={element} aria-label={value === undefined ? undefined : String(value)}><span aria-hidden="true">{display ?? '—'}</span></strong>
}
type GithubStatsData = {
  publicRepos:number
  ownRepos:number
  languageCount:number
  yearsActive:number
  languages:{name:string;count:number;percent:number}[]
  updatedAt:string
}
function GitHubNumbers({ github }: { github: string }) {
  const {t}=useTranslation()
  const [stats,setStats]=useState<GithubStatsData|null>(null)
  const [loading,setLoading]=useState(true)
  const [unavailable,setUnavailable]=useState(false)
  useEffect(()=>{
    let active=true
    fetch('/api/content?view=github-stats')
      .then(async response=>{if(!response.ok)throw new Error('GitHub stats unavailable');return response.json()})
      .then(data=>{if(active)setStats(data as GithubStatsData)})
      .catch(()=>{if(active)setUnavailable(true)})
      .finally(()=>{if(active)setLoading(false)})
    return()=>{active=false}
  },[])
  const metrics=[
    {label:t('Repositórios públicos'),value:stats?.publicRepos},
    {label:t('Projetos autorais'),value:stats?.ownRepos},
    {label:t('Linguagens principais'),value:stats?.languageCount},
    {label:t('Anos no GitHub'),value:stats?.yearsActive},
  ]
  return <div className="pf-numbers">
    <h2>{t('Números reais')}</h2>
    <div className="pf-github-metrics">
      {metrics.map(metric=><div className="pf-github-metric" key={metric.label}>
        <span>{metric.label}</span>
        <strong>{loading?'—':metric.value===undefined?'—':metric.value}</strong>
      </div>)}
    </div>
    <div className="pf-github-languages">
      <div className="pf-github-languages-heading"><strong>{t('Linguagens principais por repositório')}</strong><span>{stats?.languages.length||0} {t('linguagens')}</span></div>
      {stats?.languages.length ? <>
        <div className="pf-github-language-bar" role="img" aria-label={stats.languages.map(x=>x.name+' '+x.percent+'%').join(', ')}>
          {stats.languages.map(language=><span key={language.name} style={{width:language.percent+'%'}} title={language.name+' '+language.percent+'%'}/>)}
        </div>
        <div className="pf-github-language-legend">
          {stats.languages.map(language=><span key={language.name}><i/>{language.name}<b>{language.percent}%</b></span>)}
        </div>
      </>:<p>{loading?t('Carregando dados do GitHub...'):t('Distribuição de linguagens indisponível no momento.')}</p>}
    </div>
    <div className="pf-github-footnote">
      <a href={github} target="_blank" rel="noreferrer">github.com/EricIkeda1</a>
      <span>{loading?t('Atualizando...'):stats?t('Dados atualizados automaticamente'):unavailable?t('Dados públicos do GitHub indisponíveis no momento.'):''}</span>
    </div>
  </div>
}
function CertificateShowcase({ certificates }: { certificates: PortfolioCertificate[] }) {
 const {t}=useTranslation()
 const items=certificates.filter(x=>x.published!==false).sort((x,y)=>x.sort_order-y.sort_order)
 const categories=['Todos',...Array.from(new Set(items.map(x=>x.issuer?.trim()).filter(Boolean) as string[]))]
 const [category,setCategory]=useState('Todos'),[search,setSearch]=useState(''),[slide,setSlide]=useState(0),[selected,setSelected]=useState<number|null>(null),[zoom,setZoom]=useState(100)
 const dialog=useRef<HTMLDialogElement>(null)
 const visible=items.filter(x=>(category==='Todos'||x.issuer===category)&&(!search||[x.title,x.issuer,x.description].join(' ').toLowerCase().includes(search.toLowerCase())))
 const current=visible.find(x=>x.id===selected),activeIndex=visible.findIndex(x=>x.id===selected)
 const open=(id:number)=>{setSelected(id);setZoom(100)}
 useEffect(()=>{if(selected!==null&&current){if(!dialog.current?.open)dialog.current?.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old}}},[selected,current])
 const close=()=>{dialog.current?.close();setSelected(null);setZoom(100)}
 const move=(n:number)=>{if(visible.length)setSelected(visible[(Math.max(0,activeIndex)+n+visible.length)%visible.length].id)}
 if(!items.length)return null
 const featured=visible.length?visible[slide%visible.length]:undefined
 return <section className="pf-certificates" id="certificados"><div className="pf-certificates-inner">
  <header className="pf-certificates-heading"><div><h2>{t('Coleção de certificados')}</h2><p>{t('Formações, cursos e especializações concluídos.')}</p></div><span className="pf-certificates-total">♙ <strong>{items.length}</strong> {t('certificados')}</span></header>
  <div className="pf-certificate-toolbar"><nav className="pf-certificate-filters" aria-label={t('Filtrar certificados')}>{categories.map(name=><button key={name} className={category===name?'is-active':''} onClick={()=>{setCategory(name);setSlide(0);setSelected(null)}}>{t(name)}</button>)}</nav><label className="pf-certificate-search"><span>⌕</span><input value={search} onChange={e=>{setSearch(e.target.value);setSlide(0);setSelected(null)}} placeholder={t('Buscar certificados...')} aria-label={t('Buscar certificados')}/></label></div>
  {featured?<article className="pf-certificate-feature pf-certificate-editorial">
    <div className="pf-certificate-feature-info">
      <span className="pf-certificate-category">{t(featured.issuer||'Certificado')}</span>
      <h3>{t(featured.title)}</h3>
      <strong className="pf-certificate-issuer">{featured.issuer}</strong>
      <p>{featured.description||t('Certificado de conclusão disponível para visualização.')}</p>
      <div className="pf-certificate-feature-meta">{featured.issued_at&&<span>▢ {featured.issued_at}</span>}{featured.workload&&<span>◷ {featured.workload}</span>}</div>
      <button type="button" className="pf-certificate-details" onClick={()=>open(featured.id)}>{t('Ver detalhes')} <span>→</span></button>
    </div>
    <div className="pf-certificate-editorial-gallery">
      <div className="pf-certificate-editorial-track" >
        {visible.slice(slide,slide+3).map((item,i)=><button type="button" key={item.id} className={`pf-certificate-editorial-document ${i===0?'is-active':''}`} onClick={()=>open(item.id)} aria-label={t('Visualizar certificado')+': '+t(item.title)}>
          <img src={item.image_url} alt={t(item.title)} loading="lazy" onLoad={e=>e.currentTarget.closest('button')?.classList.toggle('is-landscape',e.currentTarget.naturalWidth>e.currentTarget.naturalHeight)}/>
          <span>{t('Visualizar documento')}</span>
        </button>)}
      </div>
    </div>
    <footer className="pf-certificate-feature-footer">
      <span><strong>{String((slide%Math.max(1,visible.length))+1).padStart(2,'0')}</strong> / {String(visible.length).padStart(2,'0')}</span>
      <div className="pf-certificate-dots">{visible.map((x,i)=><button key={x.id} className={i===slide?'is-active':''} onClick={()=>setSlide(i)} aria-label={t('Abrir certificado')+' '+(i+1)}/>)}</div>
      <div className="pf-certificate-feature-arrows"><button onClick={()=>setSlide(i=>(i-1+visible.length)%visible.length)} aria-label={t('Anterior')}>←</button><button onClick={()=>setSlide(i=>(i+1)%visible.length)} aria-label={t('Próximo')}>→</button></div>
    </footer>
  </article>:<div className="pf-certificates-empty">{t('Nenhum certificado encontrado.')}</div>}
 </div><dialog ref={dialog} className="pf-certificate-viewer" onCancel={close} onClick={e=>{if(e.target===e.currentTarget)close()}}>{current&&<><header className="pf-viewer-header"><span className="pf-viewer-brand">{(current.issuer||'C').slice(0,2)}</span><div className="pf-viewer-heading"><strong>{t(current.title)}</strong><span>{current.issuer}{current.workload?' • '+current.workload:''}{current.issued_at?' • '+current.issued_at:''}</span></div><a className="pf-viewer-download" href={current.image_url} download target="_blank" rel="noreferrer">↓ {t('Baixar')}</a><button onClick={()=>window.open(current.image_url,'_blank','noopener,noreferrer')} aria-label={t('Abrir original')}>□</button><button onClick={close} aria-label={t('Fechar')}>×</button></header><div className="pf-viewer-stage"><button className="pf-viewer-arrow pf-viewer-prev" onClick={()=>move(-1)} aria-label={t('Anterior')}>‹</button><div className="pf-viewer-document"><img src={current.image_url} alt={t(current.title)} style={{width:zoom+'%'}}/></div><button className="pf-viewer-arrow pf-viewer-next" onClick={()=>move(1)} aria-label={t('Próximo')}>›</button></div><div className="pf-viewer-controls"><span className="pf-viewer-pages">{activeIndex+1} / {visible.length}</span><div className="pf-viewer-zoom"><button onClick={()=>setZoom(v=>Math.max(50,v-10))}>−</button><span>{zoom}%</span><button onClick={()=>setZoom(v=>Math.min(200,v+10))}>＋</button></div><button className="pf-viewer-fullscreen" onClick={()=>dialog.current?.requestFullscreen?.()} aria-label={t('Tela cheia')}>⛶</button></div></>}</dialog></section>
}
function PortfolioView(){
  const {content}=usePortfolioContent(); const {t}=useTranslation()
  const [journeyXp, setJourneyXp] = useState(0)
  const [mobileMenu,setMobileMenu]=useState(false);const [dark,setDark]=useState(false);const [menu,setMenu]=useState(false);const [selected,setSelected]=useState<PortfolioProject|null>(null)
  const root=useRef<HTMLDivElement>(null);const nav=useRef<HTMLElement>(null);const dialog=useRef<HTMLDialogElement>(null);const toggle=useRef<HTMLButtonElement>(null)
  useEffect(()=>{const query=matchMedia('(max-width:760px)');const sync=()=>{setMobileMenu(query.matches);if(!query.matches)setMenu(false)};sync();query.addEventListener('change',sync);return()=>query.removeEventListener('change',sync)},[])
  usePortfolioMotion(root)
  const projects=content.projects.filter(p=>p.published!==false).sort((a,b)=>a.sort_order-b.sort_order)
  useEffect(()=>{try{const stored=localStorage.getItem('portfolio-theme');setDark(stored?stored==='dark':matchMedia('(prefers-color-scheme: dark)').matches)}catch{/* optional storage */}},[])
  useEffect(()=>{const meta=document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');const old=meta?.content;if(meta)meta.content=dark?'#27231f':'#d9cec2';return()=>{if(meta&&old)meta.content=old}},[dark])
  useEffect(()=>{if(!menu)return;const close=(e:KeyboardEvent)=>{if(e.key==='Escape'){setMenu(false);toggle.current?.focus()}};const outside=(e:PointerEvent)=>{if(!nav.current?.contains(e.target as Node))setMenu(false)};document.addEventListener('keydown',close);document.addEventListener('pointerdown',outside);return()=>{document.removeEventListener('keydown',close);document.removeEventListener('pointerdown',outside)}},[menu])
  useEffect(()=>{if(!selected)return;dialog.current?.showModal();const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old}},[selected])
  const changeTheme=()=>{setDark(!dark);try{localStorage.setItem('portfolio-theme',dark?'light':'dark')}catch{/* optional storage */}}
  useEffect(()=>{
    const media=matchMedia('(prefers-reduced-motion: reduce)')
    if(media.matches || !('IntersectionObserver' in window))return
    const elements=root.current?.querySelectorAll<HTMLElement>('main > section, .pf-project-card, .pf-tech, .pf-contact')
    const observer=new IntersectionObserver(entries=>{entries.forEach(entry=>{
      entry.target.classList.toggle('pf-visible',entry.isIntersecting)
    })},{threshold:0,rootMargin:'0px 0px -24px 0px'})
    elements?.forEach(element=>{element.classList.add('pf-reveal');observer.observe(element)})
    const restore=()=>{if(media.matches){observer.disconnect();elements?.forEach(element=>element.classList.remove('pf-reveal'))}}
    media.addEventListener('change',restore)
    return()=>{observer.disconnect();media.removeEventListener('change',restore);elements?.forEach(element=>element.classList.remove('pf-reveal'))}
  },[projects.map(p=>p.id).join(',')])
  return <div ref={root} className="pf-home" data-theme={dark?'dark':'light'} id="inicio">
    <ScrollProgress/>
    <header className="pf-nav" ref={nav}><a className="pf-brand" href="#inicio" onClick={()=>setMenu(false)}><ProtectedLogo className="pf-brand-logo"/></a><nav id="pf-menu" className={menu?'is-open':''} aria-label={t('Navegação principal')} inert={mobileMenu && !menu}><div className="pf-menu-inner">{[['Início','#inicio'],['Projetos','#experiencia'],['Certificados','#certificados'],['Sobre','#sobre'],['Contato','#contato']].map(([label,href])=><a key={href} href={href} onClick={()=>setMenu(false)}>{t(label)}</a>)}</div></nav><div className="pf-nav-tools"><div className="pf-nav-socials" aria-label={t('Redes sociais')}><a href="https://www.linkedin.com/in/ericikeda1/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" title="LinkedIn"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M19 3a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h14ZM8.1 10H5.7v8h2.4v-8ZM6.9 6.1a1.4 1.4 0 1 0 0 2.8 1.4 1.4 0 0 0 0-2.8ZM18.3 13.4c0-2.4-1.3-3.6-3.1-3.6a2.7 2.7 0 0 0-2.4 1.3V10h-2.4v8h2.4v-4.2c0-1.1.2-2.2 1.6-2.2s1.5 1.2 1.5 2.3V18h2.4v-4.6Z"/></svg></a><a href="https://github.com/EricIkeda1" target="_blank" rel="noopener noreferrer" aria-label="GitHub" title="GitHub"><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M12 .9a11.1 11.1 0 0 0-3.5 21.6c.6.1.8-.3.8-.6v-2.1c-3.2.7-3.9-1.4-3.9-1.4-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.1.1 1.7 1.1 1.7 1.1 1 .1.8 2.1 3.4 1.6.1-.7.4-1.2.7-1.5-2.6-.3-5.3-1.3-5.3-5.8 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.3 1.2a11.4 11.4 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.2 0 4.5-2.7 5.5-5.3 5.8.4.3.8 1 .8 2v3c0 .3.2.7.8.6A11.1 11.1 0 0 0 12 .9Z"/></svg></a></div><a className="pf-nav-xp" href="#jornada" aria-label={`${journeyXp} XP · ${t('Suas conquistas')}`}><span key={journeyXp}>{journeyXp}</span><small>XP</small></a><LanguageSelector/><button className="pf-theme" onClick={changeTheme} aria-label={t(dark?'Ativar tema claro':'Ativar tema escuro')}><ThemeIcon dark={dark}/></button><button ref={toggle} className="pf-menu-button" onClick={()=>setMenu(!menu)} aria-expanded={menu} aria-controls="pf-menu" aria-label={t(menu?'Fechar menu':'Abrir menu')}><span/><span/><span/></button></div></header>
    <main className="pf-content">
      <section className="pf-hero"><div><span className="pf-eyebrow">{t('PORTFÓLIO • WEB & MOBILE')}</span><h1>Eric Ikeda</h1><DeveloperRoles/><div className="pf-hero-actions">
        <a className="pf-button" href="#experiencia">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="3" y="7" width="18" height="14" rx="3"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M3 13h18m-11 0v2h4v-2"/></svg>
          {t('Portfólio')}
        </a>
        <a className="pf-hero-social pf-hero-linkedin" href="https://www.linkedin.com/in/ericikeda1/" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M20.45 2H3.55A1.55 1.55 0 0 0 2 3.55v16.9A1.55 1.55 0 0 0 3.55 22h16.9A1.55 1.55 0 0 0 22 20.45V3.55A1.55 1.55 0 0 0 20.45 2ZM8 19H5V9h3ZM6.5 7.7A1.7 1.7 0 1 1 6.5 4.3a1.7 1.7 0 0 1 0 3.4ZM19 19h-3v-5.2c0-2.5-3-2.3-3 0V19h-3V9h3v1.3c1.4-2.5 6-2.6 6 2.4Z"/></svg>
          LinkedIn
        </a>
        <a className="pf-hero-social" href="https://github.com/EricIkeda1" target="_blank" rel="noopener noreferrer">
          <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 1a11 11 0 0 0-3.48 21.44c.55.1.75-.24.75-.53v-2.05c-3.06.67-3.71-1.3-3.71-1.3-.5-1.27-1.22-1.61-1.22-1.61-1-.69.08-.67.08-.67 1.1.08 1.68 1.13 1.68 1.13.98 1.68 2.57 1.19 3.2.91.1-.71.38-1.19.69-1.46-2.44-.28-5.01-1.22-5.01-5.44 0-1.2.43-2.18 1.13-2.95-.11-.28-.49-1.4.11-2.91 0 0 .92-.3 3.03 1.13a10.5 10.5 0 0 1 5.5 0c2.1-1.43 3.02-1.13 3.02-1.13.6 1.51.22 2.63.11 2.91.7.77 1.13 1.75 1.13 2.95 0 4.23-2.58 5.16-5.03 5.43.4.35.75 1.02.75 2.06v3c0 .29.2.64.76.53A11 11 0 0 0 12 1Z"/></svg>
          GitHub
        </a>
      </div></div><div className="pf-hero-art"><WebShopPreview/><span className="pf-art-caption">{t('WebShop • prévia do projeto')}</span></div></section>
      <PortfolioJourney onProgress={setJourneyXp}/>
      <section className="pf-about-row" id="sobre"><div className="pf-about"><img className="pf-about-photo" src="/api/profile-image?size=avatar" alt="Eric Ikeda" width="160" height="160" loading="eager" decoding="async"/><h2>{t('Sobre')}</h2><p>{t('Sou de Ibiporã, PR. Crio interfaces web e mobile com React, TypeScript e Flutter.')}</p><details><summary>{t('Mais sobre meu trabalho')}</summary>{content.about_text.split(/\n\s*\n/).map((paragraph,i)=><p key={i}>{t(paragraph)}</p>)}</details><span className="pf-signature" aria-label="Eric">Eric.</span></div><GitHubNumbers github={content.github}/></section>
      <section className="pf-projects" id="experiencia"><div className="pf-section-title"><h2>{t('Projetos')}</h2><span>{t('Ideias que viraram experiências.')}</span></div><ProjectCarousel count={projects.length}>{projects.map(project=><button className="pf-project-card" key={project.id} onClick={()=>{setSelected(project);window.dispatchEvent(new Event('portfolio-project-open'))}}><ProjectPreview project={project}/><div className="pf-project-info"><div><h3>{project.name}</h3><p>{t(project.type)}{project.tags.length ? ` · ${project.tags.slice(0,2).join(' / ')}`:''}</p></div><span className="pf-project-plus" aria-hidden="true">+</span></div></button>)}</ProjectCarousel>{!projects.length&&<p>{t('Nenhum projeto cadastrado.')}</p>}</section>
      <CertificateShowcase certificates={content.certificates}/>
      <section className="pf-stack" id="habilidades"><h2>{t('Stack técnica')}</h2><div>{stack.map(([name,slug])=><div className="pf-tech" key={name}><img src={`/tech/${slug}.svg`} alt="" width="38" height="38" loading="lazy"/><span>{name}</span></div>)}</div></section>
      <section className="pf-academic" id="formacao"><div><h2>{t('Trajetória acadêmica')}</h2><h3>{t('Engenharia de Software')}</h3><p>UniSenaiPR · Londrina</p></div><dl><div><dt>{t('Ingresso')}</dt><dd>{t('Julho de 2021')}</dd></div><div><dt>{t('Conclusão')}</dt><dd>{t('Agosto de 2026')}</dd></div></dl><figure className="pf-campus"><img src="https://unisenaipr.com.br/documents/13408686/13604051/unisenai-campus-londrina%20%285%29%20%281%29-10638643.jpg/06fdb88d-851c-9950-f9a1-6b9a06c1fcc0?download=true" alt="Campus UniSenai PR em Londrina" loading="lazy" decoding="async" width="800" height="500"/><figcaption><span>UniSenai PR</span><a href="https://unisenaipr.com.br/campus-e-polos" target="_blank" rel="noreferrer">Campus Londrina · Foto institucional</a></figcaption></figure></section>
      <section className="pf-evolution" id="evolucao"><h2>{t('Evolução do portfólio')}</h2><p className="pf-evolution-intro">{t('Cada versão, um novo olhar. Explore essa evolução.')}</p><ol>{versions.map((url,i)=><li key={url}><a href={url} target={i<4?'_blank':undefined} rel={i<4?'noreferrer':undefined} aria-label={`${t('Portfólio')} V${i+1}`}><div className={`pf-version-preview pf-version-${i}`} aria-hidden="true"><header><span/><span/><span/></header><i/><div><b/><b/><b/></div><em>Eric Ikeda</em></div><span className="pf-version-dot"/><strong>V{i+1}</strong><span className="pf-version-invite">{t(i===4?'Você está aqui':'Explorar versão')}</span>{i===4&&<small>{t('Atual')}</small>}</a></li>)}</ol></section>
      <PortfolioRating/>
    </main>
    <footer className="pf-footer" id="contato"><div className="pf-contact"><h2>{t('Vamos conversar')}</h2><ContactForm/></div><div className="pf-footer-bottom"><a href="#inicio"><ProtectedLogo className="pf-brand-logo" loading="lazy"/></a><a className="pf-footer-domain" href="https://ericyikeda.com.br/">ericyikeda.com.br</a><span>{t('Desenvolvido por Eric Y. Ikeda')}</span></div></footer>
    {selected&&<dialog ref={dialog} className="pf-dialog" aria-labelledby="pf-project-title" onCancel={()=>setSelected(null)} onClick={e=>{if(e.target===e.currentTarget)setSelected(null)}}><button className="pf-dialog-close" aria-label={t('Fechar')} onClick={()=>setSelected(null)}>×</button><ProjectDetailsMedia key={selected.id} project={selected}/><div className="pf-dialog-copy"><span className="pf-eyebrow">{t(selected.type)}</span><h2 id="pf-project-title">{selected.name}</h2><p>{t(selected.description)}</p><div className="pf-tags">{selected.tags.map(tag=><span key={tag}>{tag}</span>)}</div><ul>{selected.highlights.map(item=><li key={item}>{t(item)}</li>)}</ul>{/^https?:\/\//i.test(selected.github)&&<a className="pf-button" href={selected.github} target="_blank" rel="noreferrer">{t('Acessar projeto')}</a>}</div></dialog>}
  </div>
}
export default function PortfolioHome(){return <PortfolioContentProvider><PortfolioView/></PortfolioContentProvider>}
