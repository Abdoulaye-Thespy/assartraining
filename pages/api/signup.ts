import crypto from 'crypto'
import type { NextApiRequest, NextApiResponse } from 'next'
import { createInvitedUser } from '@/lib/users'
import { createVerification } from '@/lib/email-verification'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' })
  const { name, email, password, confirmPassword, inviteToken } = req.body ?? {}
  if (typeof name !== 'string' || name.trim().length < 2 || name.trim().length > 100 || typeof email !== 'string' || typeof password !== 'string' || typeof confirmPassword !== 'string' || password.length < 10 || password.length > 128 || typeof inviteToken !== 'string' || !/^[a-f0-9]{64}$/.test(inviteToken)) return res.status(400).json({ error: 'Invitation, nom, email et mot de passe valide requis (10 caractères minimum).' })
  if (password !== confirmPassword) return res.status(400).json({ error: 'Les deux mots de passe ne correspondent pas.' })
  const inviteTokenHash = crypto.createHash('sha256').update(inviteToken).digest('hex')
  try {
    const user = await createInvitedUser({ name, email, password, inviteTokenHash })
    let emailSent = false
    try { await createVerification(user.id, user.email, user.name); emailSent = true } catch { emailSent = false }
    return res.status(201).json({ user: { id: user.id, name: user.name, email: user.email }, emailSent })
  } catch (error) {
    if (error instanceof Error && error.message === 'EMAIL_EXISTS') return res.status(409).json({ error: 'Cet email est déjà utilisé.' })
    if (error instanceof Error && error.message === 'INVITATION_INVALID') return res.status(403).json({ error: 'Cette invitation est invalide, déjà utilisée ou expirée.' })
    return res.status(500).json({ error: 'Impossible de créer le compte ou d’envoyer la vérification.' })
  }
}
