import crypto from 'crypto'
import bcrypt from 'bcryptjs'
import { Pool } from 'pg'

export type LocalUser = { id: string; name: string; email: string; passwordHash: string; accessLevel: 'free' | 'paid'; isAdmin?: boolean; emailVerifiedAt?: string | null }

const pool = new Pool({ connectionString: process.env.DATABASE_URL })

export async function getUsers() {
  const { rows } = await pool.query('SELECT id, name, email, password_hash AS "passwordHash", access_level AS "accessLevel", is_admin AS "isAdmin", email_verified_at AS "emailVerifiedAt" FROM app_users ORDER BY created_at DESC')
  return rows as LocalUser[]
}

export async function findUserByEmail(email: string) {
  const { rows } = await pool.query('SELECT id, name, email, password_hash AS "passwordHash", access_level AS "accessLevel", is_admin AS "isAdmin", email_verified_at AS "emailVerifiedAt" FROM app_users WHERE email = $1 LIMIT 1', [email.trim().toLowerCase()])
  return (rows[0] as LocalUser | undefined) ?? null
}

export async function findUserById(id: string) {
  const { rows } = await pool.query('SELECT id, name, email, password_hash AS "passwordHash", access_level AS "accessLevel", is_admin AS "isAdmin", email_verified_at AS "emailVerifiedAt" FROM app_users WHERE id = $1 LIMIT 1', [id])
  return (rows[0] as LocalUser | undefined) ?? null
}

export async function createInvitedUser(input: { name: string; email: string; password: string; inviteTokenHash: string }) {
  const email = input.email.trim().toLowerCase()
  const id = crypto.randomUUID()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    const invitation = await client.query("SELECT email, access_level FROM invitation_tokens WHERE token_hash = $1 AND accepted_at IS NULL AND revoked_at IS NULL AND expires_at > now() FOR UPDATE", [input.inviteTokenHash])
    if (!invitation.rows[0] || invitation.rows[0].email !== email) throw new Error('INVITATION_INVALID')
    const existing = await client.query('SELECT id FROM app_users WHERE email = $1 LIMIT 1', [email])
    if (existing.rows[0]) throw new Error('EMAIL_EXISTS')
    const passwordHash = await bcrypt.hash(input.password, 12)
    await client.query('INSERT INTO app_users (id, name, email, password_hash, access_level) VALUES ($1, $2, $3, $4, $5)', [id, input.name.trim(), email, passwordHash, invitation.rows[0].access_level])
    const accepted = await client.query('UPDATE invitation_tokens SET accepted_at = now() WHERE token_hash = $1 AND accepted_at IS NULL RETURNING token_hash', [input.inviteTokenHash])
    if (!accepted.rowCount) throw new Error('INVITATION_INVALID')
    await client.query('COMMIT')
    return { id, name: input.name.trim(), email, passwordHash, accessLevel: invitation.rows[0].access_level as 'free' | 'paid' }
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function deleteUser(id: string, requestingAdminId: string) {
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('DELETE FROM email_verification_tokens WHERE user_id = $1', [id])
    const account = await client.query('SELECT email FROM app_users WHERE id = $1 FOR UPDATE', [id])
    if (!account.rows[0] || id === requestingAdminId) { await client.query('ROLLBACK'); return false }
    await client.query('DELETE FROM invitation_tokens WHERE invited_by = $1 OR email = $2', [id, account.rows[0].email])
    const result = await client.query('DELETE FROM app_users WHERE id = $1 AND id <> $2', [id, requestingAdminId])
    await client.query('COMMIT')
    return (result.rowCount ?? 0) > 0
  } catch (error) {
    await client.query('ROLLBACK')
    throw error
  } finally {
    client.release()
  }
}

export async function updateAccessLevel(id: string, accessLevel: 'free' | 'paid') {
  await pool.query('UPDATE app_users SET access_level = $1, updated_at = now() WHERE id = $2', [accessLevel, id])
}

export async function markEmailVerified(id: string) {
  await pool.query('UPDATE app_users SET email_verified_at = now(), updated_at = now() WHERE id = $1', [id])
}

export function publicUser(user: LocalUser) {
  return { id: user.id, name: user.name, email: user.email, accessLevel: user.accessLevel, isAdmin: Boolean(user.isAdmin), emailVerifiedAt: user.emailVerifiedAt ?? null }
}

export { pool }
