import type { NextApiRequest, NextApiResponse } from 'next'
import { createVerification } from '@/lib/email-verification'
import { findUserByEmail, pool } from '@/lib/users'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' })
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : ''
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return res.status(400).json({ error: 'Saisissez une adresse email valide.' })
  const generic = { message: 'Si un compte non vérifié correspond à cette adresse, un nouveau lien de confirmation sera envoyé.' }
  try {
    const user = await findUserByEmail(email)
    if (user && !user.emailVerifiedAt) {
      const recent = await pool.query("SELECT 1 FROM email_verification_tokens WHERE user_id = $1 AND created_at > now() - interval '60 seconds' LIMIT 1", [user.id])
      if (!recent.rows[0]) await createVerification(user.id, user.email, user.name)
    }
  } catch {}
  return res.status(200).json(generic)
}
