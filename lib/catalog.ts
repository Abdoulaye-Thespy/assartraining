import crypto from 'crypto'
import { Resend } from 'resend'
import { pool } from '@/lib/users'

export type VideoRecord = { id: string; title: string; url: string; description: string; createdAt: string }

export function parseYoutubeUrl(rawUrl: string) {
  if (typeof rawUrl !== 'string' || rawUrl.length > 2048) return null
  let url: URL
  try { const value = rawUrl.trim(); url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`) } catch { return null }
  if (url.protocol !== 'https:' || !['youtube.com', 'www.youtube.com', 'm.youtube.com', 'youtu.be', 'www.youtu.be'].includes(url.hostname)) return null
  const id = url.hostname.endsWith('youtu.be') ? url.pathname.split('/').filter(Boolean)[0] : url.pathname.match(/^\/(?:shorts|embed|live)\/([^/?]+)/)?.[1] ?? (url.pathname === '/watch' ? url.searchParams.get('v') : null)
  return id && /^[A-Za-z0-9_-]{6,20}$/.test(id) ? { id, url: url.toString() } : null
}

export async function listVideos(): Promise<VideoRecord[]> {
  const { rows } = await pool.query('SELECT id, title, url, description, created_at AS "createdAt" FROM videos ORDER BY created_at DESC')
  return rows
}

export async function addVideo(input: { url: string; title?: string; description?: string; createdBy: string }) {
  const parsedUrl = parseYoutubeUrl(input.url)
  if (!parsedUrl) throw new Error('INVALID_VIDEO_URL')
  const videoId = parsedUrl.id
  const id = crypto.randomUUID()
  const title = input.title?.trim().slice(0, 140) || `Vidéo YouTube ${videoId}`
  const description = input.description?.trim().slice(0, 1000) || ''
  try {
    const { rows } = await pool.query('INSERT INTO videos (id, title, url, description, created_by) VALUES ($1, $2, $3, $4, $5) RETURNING id, title, url, description, created_at AS "createdAt"', [id, title, parsedUrl.url, description, input.createdBy])
    return rows[0] as VideoRecord
  } catch (error) {
    if ((error as { code?: string }).code === '23505') throw new Error('VIDEO_EXISTS')
    throw error
  }
}

export async function deleteVideo(id: string) {
  const { rowCount } = await pool.query('DELETE FROM videos WHERE id = $1', [id])
  return (rowCount ?? 0) > 0
}

export async function listInvitations() {
  const { rows } = await pool.query("SELECT email, access_level AS \"accessLevel\", expires_at AS \"expiresAt\", accepted_at AS \"acceptedAt\", revoked_at AS \"revokedAt\", created_at AS \"createdAt\", CASE WHEN accepted_at IS NOT NULL THEN 'accepted' WHEN revoked_at IS NOT NULL THEN 'revoked' WHEN expires_at <= now() THEN 'expired' ELSE 'pending' END AS status FROM invitation_tokens ORDER BY created_at DESC LIMIT 200")
  return rows
}

export async function sendInvitation(input: { email: string; accessLevel: 'free' | 'paid'; invitedBy: string }) {
  const email = input.email.trim().toLowerCase()
  const resendKey = process.env.RESEND_API_KEY ?? process.env.RESEND_API_KEY_2
  const from = process.env.RESEND_FROM_EMAIL ?? process.env.RESEND_FROM_EMAIL_2
  if (!resendKey || !from) throw new Error('EMAIL_NOT_CONFIGURED')
  const rawToken = crypto.randomBytes(32).toString('hex')
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
  await pool.query('UPDATE invitation_tokens SET revoked_at = now() WHERE email = $1 AND accepted_at IS NULL AND revoked_at IS NULL', [email])
  await pool.query("INSERT INTO invitation_tokens (token_hash, email, access_level, invited_by, expires_at) VALUES ($1, $2, $3, $4, now() + interval '24 hours')", [tokenHash, email, input.accessLevel, input.invitedBy])
  const baseUrl = process.env.APP_BASE_URL ?? process.env.NEXTAUTH_URL ?? 'http://localhost:3000'
  const resend = new Resend(resendKey)
  const { error } = await resend.emails.send({ from, to: [email], subject: 'Votre invitation ASSAR', html: `<p>Bonjour,</p><p>Vous êtes invité(e) à rejoindre ASSAR. Créez votre compte dans les prochaines 24 heures :</p><p><a href="${baseUrl}/signup?invite=${rawToken}">Accepter mon invitation</a></p><p>Après création du compte, confirmez votre adresse email pour accéder aux vidéos. Le lien d’invitation expire dans 24 heures.</p>` }, { idempotencyKey: `assar-invite/${tokenHash}` })
  if (error) {
    await pool.query('DELETE FROM invitation_tokens WHERE token_hash = $1', [tokenHash])
    throw new Error('INVITATION_EMAIL_FAILED')
  }
  return true
}

export async function getInvitation(token: string) {
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
  const { rows } = await pool.query("SELECT email, access_level AS \"accessLevel\", expires_at AS \"expiresAt\" FROM invitation_tokens WHERE token_hash = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now()", [tokenHash])
  return rows[0] ?? null
}
