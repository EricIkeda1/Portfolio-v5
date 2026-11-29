import { useEffect, useRef, useState } from 'react'
import PushNotifications from './PushNotifications'

type InstallEvent = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export function useAdminInstall() {
  const pending = useRef<InstallEvent | null>(null)
  const [available, setAvailable] = useState(false)
  const [installed, setInstalled] = useState(false)
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  useEffect(() => {
    const media = matchMedia('(display-mode: standalone)')
    const sync = () => setInstalled(media.matches || !!(navigator as Navigator & { standalone?: boolean }).standalone)
    const ready = (event: Event) => {
      event.preventDefault()
      pending.current = event as InstallEvent
      setAvailable(true)
    }
    const done = () => { pending.current = null; setAvailable(false); setInstalled(true); setNotice('App instalado neste aparelho.') }
    sync()
    window.addEventListener('beforeinstallprompt', ready)
    window.addEventListener('appinstalled', done)
    media.addEventListener('change', sync)
    if ('serviceWorker' in navigator && window.isSecureContext) {
      void navigator.serviceWorker.register('/admin-notifications-sw.js', { scope: '/admin' })
        .catch(() => setNotice('Não foi possível preparar a instalação. Recarregue a página para tentar novamente.'))
    }
    return () => {
      window.removeEventListener('beforeinstallprompt', ready)
      window.removeEventListener('appinstalled', done)
      media.removeEventListener('change', sync)
    }
  }, [])
  const install = async () => {
    const event = pending.current
    if (!event || busy) return
    setBusy(true); setNotice('')
    try {
      await event.prompt()
      const choice = await event.userChoice
      setNotice(choice.outcome === 'accepted' ? 'Instalação solicitada. Aguarde a confirmação do navegador.' : 'Instalação cancelada. Você pode instalar depois pelo menu do navegador.')
    } catch { setNotice('Não foi possível concluir. Tente instalar pelo menu do navegador.') }
    finally { pending.current = null; setAvailable(false); setBusy(false) }
  }
  return { available, installed, busy, notice, install }
}

export default function InstallAppPanel({ installation }: { installation: ReturnType<typeof useAdminInstall> }) {
  const { available, installed, busy, notice, install } = installation
  return <>
    <div className="admin-dashboard-heading"><div><span className="admin-eyebrow">No seu aparelho</span><h1>Instalar app</h1><p>Acesse o painel pelo ícone na tela inicial, em uma janela própria.</p></div></div>
    <section className="admin-panel-card admin-push-panel" aria-labelledby="install-heading">
      <h2 id="install-heading">Seu portfólio, sempre por perto</h2>
      <p>Gerencie projetos, avaliações e mensagens pelo app do painel. O acesso continua protegido pelo seu login e precisa de conexão com a internet.</p>
      {installed ? <p role="status"><strong>Você já está usando o app instalado.</strong></p> : <>
        {available && <div className="admin-form-row"><button type="button" className="admin-primary-action" disabled={busy} onClick={() => void install()}>{busy ? 'Instalando…' : 'Instalar neste aparelho'}</button></div>}
        {!available && <p>Se a instalação direta não estiver disponível, use as opções abaixo. Caso já tenha instalado, abra pelo ícone do app.</p>}
        <h3>Android</h3><p>No Chrome, abra o menu de três pontos e escolha “Instalar aplicativo” ou “Adicionar à tela inicial”.</p>
        <h3>iPhone ou iPad</h3><p>No Safari, toque em Compartilhar e depois em “Adicionar à Tela de Início”. Se aparecer, mantenha “Abrir como App” ativado.</p>
        <h3>Computador</h3><p>No Chrome ou Edge, procure a opção de instalar este site na barra de endereço ou no menu do navegador.</p>
      </>}
      {notice && <p className="admin-toast-demo" role="status">{notice}</p>}
    </section>
    <PushNotifications />
  </>
}
