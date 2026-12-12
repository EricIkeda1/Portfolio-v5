import { parsePersonalRun, readPersonalRun, savePersonalRun } from './_lib/personal-run.js'
import { requireAdmin } from './_lib/auth.js'
import { ensureSchema, getSql, readPortfolioContent, normalizeCertificate } from './_lib/db.js'
import { allowMethods, noStore } from './_lib/http.js'
import { enforceSameOrigin, requireJson } from './_lib/security.js'

const MAX_TEXT = 10_000
const MAX_URL = 2_048

function isHttpUrl(value: string) {
  try {
    const url = new URL(value)
    return url.protocol === 'https:' || url.protocol === 'http:'
  } catch {
    return false
  }
}

export default async function handler(req: any, res: any) {
  noStore(res)
  if (!allowMethods(req, res, ['GET', 'PUT', 'POST', 'DELETE'])) return

  if (req.method !== 'GET') {
    if (!enforceSameOrigin(req, res)) return
    if (req.method !== 'DELETE' && !requireJson(req, res)) return
  }

  if (!await requireAdmin(req, res)) return

  try {
    if (req.query?.personal_run === '1') {
      if (req.method === 'GET') return res.status(200).json({ run: await readPersonalRun() })
      const run = req.body?.run === null ? null : parsePersonalRun(req.body?.run)
      if (req.body?.run !== null && !run) return res.status(400).json({ error: 'Confira distância, duração, data e URL direta da atividade no Strava.' })
      await savePersonalRun(run)
      return res.status(200).json({ ok: true })
    }
    await ensureSchema()

    if (req.query?.certificates === '1') {
      const sql = getSql()
      if (req.method === 'DELETE') {
        const id = Number(req.query?.id)
        if (!Number.isInteger(id) || id <= 0) return res.status(400).json({ error: 'ID inválido.' })
        await sql`DELETE FROM portfolio_certificates WHERE id = ${id}`
        return res.status(200).json({ ok: true })
      }

      if (req.method === 'POST' || req.method === 'PUT') {
        const rawOrder = Number(req.body?.sort_order)
        const certificate = {
          title: String(req.body?.title ?? '').trim().slice(0, 180),
          issuer: String(req.body?.issuer ?? '').trim().slice(0, 180),
          description: String(req.body?.description ?? '').trim().slice(0, 2000),
          issued_at: String(req.body?.issued_at ?? '').trim().slice(0, 80),
          workload: String(req.body?.workload ?? '').trim().slice(0, 80),
          image_url: String(req.body?.image_url ?? '').trim().slice(0, 2048),
          sort_order: Number.isFinite(rawOrder) ? Math.max(0, Math.min(10000, Math.trunc(rawOrder))) : 0,
          published: req.body?.published !== false,
        }
        if (!certificate.title || !certificate.image_url || !isHttpUrl(certificate.image_url)) {
          return res.status(400).json({ error: 'Informe título e uma URL HTTP/HTTPS válida para a imagem.' })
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
      }
    }

    if (req.method === 'GET') {
      return res.status(200).json(await readPortfolioContent(true))
    }

    const aboutText = String(req.body?.about_text ?? '').trim()
    const profileImageUrl = String(req.body?.profile_image_url ?? '').trim()
    const whatsapp = String(req.body?.whatsapp ?? '').trim()
    const email = String(req.body?.email ?? '').trim()
    const github = String(req.body?.github ?? '').trim()
    const linkedin = String(req.body?.linkedin ?? '').trim()
    const resumeUrl = String(req.body?.resume_url ?? '').trim()

    if (!aboutText || !whatsapp || !email || !github || !linkedin || !resumeUrl) {
      return res.status(400).json({ error: 'Preencha texto, WhatsApp, e-mail, GitHub, LinkedIn e o link do currículo.' })
    }

    if (aboutText.length > MAX_TEXT || [profileImageUrl, github, linkedin, resumeUrl].some((value) => value.length > MAX_URL)) {
      return res.status(400).json({ error: 'Um ou mais campos ultrapassaram o tamanho permitido.' })
    }

    if (![github, linkedin, resumeUrl].every(isHttpUrl) || (profileImageUrl && !isHttpUrl(profileImageUrl))) {
      return res.status(400).json({ error: 'Informe apenas URLs HTTP/HTTPS válidas.' })
    }

    const sql = getSql()
    await sql`
      UPDATE portfolio_settings
      SET about_text = ${aboutText},
          profile_image_url = ${profileImageUrl || null},
          whatsapp = ${whatsapp.slice(0, 40)},
          email = ${email.slice(0, 254)},
          github = ${github},
          linkedin = ${linkedin},
          resume_url = ${resumeUrl},
          updated_at = now()
      WHERE id = 1
    `

    return res.status(200).json(await readPortfolioContent(true))
  } catch (error) {
    console.error(`${req.method} /api/admin-content`, error)
    return res.status(500).json({ error: 'Não foi possível atualizar o conteúdo.' })
  }
}
