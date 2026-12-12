import { useEffect, useState, type FormEvent } from 'react'
import {
  announcePortfolioUpdate,
  createAdminCertificate,
  deleteAdminCertificate,
  updateAdminCertificate,
} from '@/lib/api'
import type { PortfolioCertificate } from '@/lib/portfolio'

type Notice = { type: 'success' | 'error'; text: string } | null
type Draft = Omit<PortfolioCertificate, 'id'>

const EMPTY: Draft = {
  title: '', issuer: '', description: '', issued_at: '', workload: '',
  image_url: '', sort_order: 1, published: true,
}

function normalizeDriveImageUrl(value: string) {
  const input = value.trim()
  const match = input.match(/drive\.google\.com\/file\/d\/([^/?]+)/) || input.match(/[?&]id=([^&]+)/)
  return match ? `https://drive.google.com/thumbnail?id=${match[1]}&sz=w1600` : input
}

export default function CertificatesEditor({ certificates, onChange }: {
  certificates: PortfolioCertificate[]
  onChange: (items: PortfolioCertificate[]) => void
}) {
  const [draft, setDraft] = useState<Draft>(EMPTY)
  const [editing, setEditing] = useState<number | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [notice, setNotice] = useState<Notice>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!showForm) setDraft(EMPTY)
  }, [showForm])

  const startNew = () => {
    setEditing(null)
    setDraft({ ...EMPTY, sort_order: Math.max(0, ...certificates.map(item => item.sort_order)) + 1 })
    setShowForm(true)
    setNotice(null)
  }

  const startEdit = (item: PortfolioCertificate) => {
    setEditing(item.id)
    setDraft({
      title: item.title, issuer: item.issuer, description: item.description,
      issued_at: item.issued_at, workload: item.workload, image_url: item.image_url,
      sort_order: item.sort_order, published: item.published !== false,
    })
    setShowForm(true)
    setNotice(null)
  }

  const save = async (event: FormEvent) => {
    event.preventDefault()
    setSaving(true)
    setNotice(null)
    try {
      const payload = { ...draft, image_url: normalizeDriveImageUrl(draft.image_url) }
      const saved = editing === null
        ? await createAdminCertificate(payload)
        : await updateAdminCertificate({ ...payload, id: editing })
      const next = editing === null
        ? [...certificates, saved]
        : certificates.map(item => item.id === saved.id ? saved : item)
      next.sort((a, b) => a.sort_order - b.sort_order || a.id - b.id)
      onChange(next)
      announcePortfolioUpdate()
      setShowForm(false)
      setEditing(null)
      setNotice({ type: 'success', text: 'Certificado salvo no Neon e atualizado no portfólio.' })
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível salvar o certificado.' })
    } finally {
      setSaving(false)
    }
  }

  const remove = async (item: PortfolioCertificate) => {
    if (!window.confirm(`Excluir “${item.title}” do portfólio?`)) return
    setNotice(null)
    try {
      await deleteAdminCertificate(item.id)
      onChange(certificates.filter(certificate => certificate.id !== item.id))
      announcePortfolioUpdate()
      setNotice({ type: 'success', text: 'Certificado excluído do Neon e removido do portfólio.' })
      if (editing === item.id) setShowForm(false)
    } catch (error) {
      setNotice({ type: 'error', text: error instanceof Error ? error.message : 'Não foi possível excluir o certificado.' })
    }
  }

  return <>
    <div className="admin-dashboard-heading">
      <div><span className="admin-eyebrow">Conteúdo do portfólio</span><h1>Certificados</h1><p>Gerencie os certificados exibidos na página pública. As alterações ficam salvas no Neon.</p></div>
      <button className="admin-primary-action" onClick={startNew}><span aria-hidden="true">＋</span> Novo certificado</button>
    </div>
    {notice && <div className={notice.type === 'error' ? 'admin-toast-demo admin-toast-error' : 'admin-toast-demo'}>{notice.text}</div>}

    {showForm && <section className="admin-panel-card admin-editor-card">
      <div className="admin-panel-title"><div><span>{editing === null ? 'NOVO REGISTRO' : 'EDIÇÃO'}</span><h2>{editing === null ? 'Adicionar certificado' : 'Editar certificado'}</h2></div><button className="admin-ghost-action" type="button" onClick={() => setShowForm(false)}>Cancelar</button></div>
      <form className="admin-certificate-form" onSubmit={save}>
        <div className="admin-form-stack">
          <label><span>Nome do certificado *</span><input required maxLength={180} value={draft.title} onChange={e => setDraft({ ...draft, title: e.target.value })} placeholder="Ex.: Desenvolvimento Web Completo"/></label>
          <label><span>Instituição emissora</span><input maxLength={180} value={draft.issuer} onChange={e => setDraft({ ...draft, issuer: e.target.value })} placeholder="Ex.: Udemy, SENAI, Itaú"/></label>
          <label><span>Descrição</span><textarea rows={4} maxLength={2000} value={draft.description} onChange={e => setDraft({ ...draft, description: e.target.value })} placeholder="Resumo do conteúdo ou das competências desenvolvidas"/></label>
          <label><span>Imagem ou link do Google Drive *</span><input required value={draft.image_url} onChange={e => setDraft({ ...draft, image_url: e.target.value })} placeholder="Cole o link compartilhável do arquivo"/></label>
          <small>O arquivo do Drive precisa estar compartilhado como “Qualquer pessoa com o link”. Links de arquivo são convertidos automaticamente para pré-visualização.</small>
        </div>
        <div className="admin-form-stack">
          <label><span>Data de conclusão</span><input value={draft.issued_at} onChange={e => setDraft({ ...draft, issued_at: e.target.value })} placeholder="Ex.: Agosto de 2024"/></label>
          <label><span>Carga horária</span><input value={draft.workload} onChange={e => setDraft({ ...draft, workload: e.target.value })} placeholder="Ex.: 40 horas"/></label>
          <label><span>Ordem de exibição</span><input type="number" min="0" max="10000" value={draft.sort_order} onChange={e => setDraft({ ...draft, sort_order: Number(e.target.value) })}/></label>
          <label className="admin-certificate-published"><input type="checkbox" checked={draft.published !== false} onChange={e => setDraft({ ...draft, published: e.target.checked })}/> <span>Publicado no portfólio</span></label>
          {draft.image_url && <div className="admin-certificate-preview"><span>PRÉ-VISUALIZAÇÃO</span><img src={normalizeDriveImageUrl(draft.image_url)} alt="Prévia do certificado" onError={e => { e.currentTarget.style.display = 'none' }}/></div>}
        </div>
        <div className="admin-form-row"><button className="admin-primary-action" type="submit" disabled={saving}>{saving ? 'Salvando...' : 'Salvar certificado'}</button></div>
      </form>
    </section>}

    <section className="admin-panel-card admin-certificate-list">
      <div className="admin-panel-title"><div><span>{String(certificates.length).padStart(2, '0')} REGISTROS</span><h2>Certificados cadastrados</h2></div></div>
      {!certificates.length ? <p className="admin-setting-description">Nenhum certificado cadastrado. Use “Novo certificado” para começar.</p> :
        <div className="admin-certificate-items">{certificates.map(item => <article className="admin-certificate-item" key={item.id}>
          <img src={normalizeDriveImageUrl(item.image_url)} alt="" loading="lazy" onError={e => { e.currentTarget.style.visibility = 'hidden' }}/>
          <div className="admin-certificate-item-copy"><strong>{item.title}</strong><span>{[item.issuer, item.issued_at, item.workload].filter(Boolean).join(' · ') || 'Complete os dados deste certificado'}</span><small className={item.published === false ? 'is-hidden' : 'is-published'}>{item.published === false ? 'Oculto' : 'Publicado'}</small></div>
          <div className="admin-certificate-item-actions"><button type="button" className="admin-ghost-action" onClick={() => startEdit(item)}>Editar</button><button type="button" className="admin-ghost-action admin-danger-action" onClick={() => void remove(item)}>Excluir</button></div>
        </article>)}</div>}
    </section>
  </>
}
