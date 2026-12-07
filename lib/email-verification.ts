import crypto from 'crypto'
import { Resend } from 'resend'
import { pool } from './users'

export async function createVerification(userId: string, email: string, name: string) {
  const resendApiKey = process.env.RESEND_API_KEY ?? process.env.RESEND_API_KEY_2
  const resendFromEmail = process.env.RESEND_FROM_EMAIL ?? process.env.RESEND_FROM_EMAIL_2
  if (!resendApiKey || !resendFromEmail) throw new Error('EMAIL_NOT_CONFIGURED')
  const rawToken = crypto.randomBytes(32).toString('hex')
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
  await pool.query('DELETE FROM email_verification_tokens WHERE user_id = $1', [userId])
  await pool.query('INSERT INTO email_verification_tokens (token_hash, user_id, expires_at) VALUES ($1, $2, now() + interval \'24 hours\')', [tokenHash, userId])
  const baseUrl = process.env.APP_BASE_URL ?? process.env.NEXTAUTH_URL ?? 'http://localhost:3000'
  const link = `${baseUrl}/verify-email?token=${rawToken}`
  const resend = new Resend(resendApiKey)
  try {
    const { error } = await resend.emails.send({ from: resendFromEmail, to: [email], subject: 'Confirmez votre adresse email ASSAR', html: `<p>Bonjour,</p><p>Ouvrez le lien dans les 24 heures, puis confirmez votre email sur la page ASSAR :</p><p><a href="${link}">Confirmer mon email</a></p><p>Ce lien expire après 24 heures et ne peut être utilisé qu'une seule fois.</p>` }, { idempotencyKey: `verify-email/${userId}/${tokenHash}` })
    if (error) throw new Error('EMAIL_SEND_FAILED')
  } catch (error) {
    await pool.query('DELETE FROM email_verification_tokens WHERE token_hash = $1', [tokenHash])
    throw error
  }
  return { delivered: true }
}

export async function consumeVerification(rawToken: string) {
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex')
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const { rows } = await client.query('DELETE FROM email_verification_tokens WHERE token_hash = $1 AND expires_at > now() RETURNING user_id', [tokenHash])
    if (!rows[0]) { await client.query('ROLLBACK'); return false }
    const updated = await client.query('UPDATE app_users SET email_verified_at = now(), updated_at = now() WHERE id = $1 RETURNING id', [rows[0].user_id])
    if (!updated.rowCount) { await client.query('ROLLBACK'); return false }
    await client.query('COMMIT')
    return true
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}
