import { requireAdmin } from './_lib/auth.js'
import { ensureSchema, getSql, normalizeCertificate } from './_lib/db.js'
import { allowMethods, noStore } from './_lib/http.js'
import { enforceSameOrigin, requireJson } from './_lib/security.js'

function cleanCertificate(body: any) {
  const rawOrder = Number(body?.sort_order)
  return {
    title: String(body?.title ?? '').trim().slice(0, 180),
    issuer: String(body?.issuer ?? '').trim().slice(0, 180),
    description: String(body?.description ?? '').trim().slice(0, 2000),
    issued_at: String(body?.issued_at ?? '').trim().slice(0, 80),
    workload: String(body?.workload ?? '').trim().slice(0, 80),
    image_url: String(body?.image_url ?? '').trim().slice(0, 2048),
    sort_order: Number.isFinite(rawOrder) ? Math.max(0, Math.min(10000, Math.trunc(rawOrder))) : 0,
    published: body?.published !== false,
  }
}

function validImageUrl(value: string) {
  try {
    const url = new URL(value)
    return (url.protocol === 'https:' || url.protocol === 'http:') &&
      (url.hostname === 'drive.google.com' || url.hostname === 'lh3.googleusercontent.com' || url.hostname.endsWith('.googleusercontent.com') || url.hostname.includes('.'))
  } catch { return false }
}

export default async function handler(req: any, res: any) {
  noStore(res)
  if (!allowMethods(req, res, ['POST', 'PUT', 'DELETE'])) return
  if (!enforceSameOrigin(req, res)) return
  if (req.method !== 'DELETE' && !requireJson(req, res)) return
  if (!await requireAdmin(req, res)) return

  try {
    await ensureSchema()
    const sql = getSql()

    if (req.method === 'DELETE') {
      const id = Number(req.query?.id)
      if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID inválido.' })
      await sql`DELETE FROM portfolio_certificates WHERE id = ${id}`
      return res.status(200).json({ ok: true })
    }

    const certificate = cleanCertificate(req.body)
    if (!certificate.title || !certificate.image_url) {
      return res.status(400).json({ error: 'Informe o título e a imagem do certificado.' })
    }
    if (!validImageUrl(certificate.image_url)) {
      return res.status(400).json({ error: 'Informe uma URL HTTP/HTTPS válida para a imagem.' })
    }

    if (req.method === 'POST') {
      const rows = await sql`
        INSERT INTO portfolio_certificates
          (title, issuer, description, issued_at, workload, image_url, sort_order, published)
        VALUES
          (${certificate.title}, ${certificate.issuer}, ${certificate.description}, ${certificate.issued_at}, ${certificate.workload}, ${certificate.image_url}, ${certificate.sort_order}, ${certificate.published})
        RETURNING *
      `
      return res.status(201).json(normalizeCertificate(rows[0] as Record<string, unknown>))
    }

    const id = Number(req.body?.id)
    if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID inválido.' })
    const rows = await sql`
      UPDATE portfolio_certificates
      SET title = ${certificate.title},
          issuer = ${certificate.issuer},
          description = ${certificate.description},
          issued_at = ${certificate.issued_at},
          workload = ${certificate.workload},
          image_url = ${certificate.image_url},
          sort_order = ${certificate.sort_order},
          published = ${certificate.published},
          updated_at = now()
      WHERE id = ${id}
      RETURNING *
    `
    if (!rows[0]) return res.status(404).json({ error: 'Certificado não encontrado.' })
    return res.status(200).json(normalizeCertificate(rows[0] as Record<string, unknown>))
  } catch (error) {
    console.error(`${req.method} /api/admin-certificates`, error)
    return res.status(500).json({ error: 'Não foi possível atualizar os certificados.' })
  }
}
