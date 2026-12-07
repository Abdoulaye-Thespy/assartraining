import type { NextApiRequest, NextApiResponse } from 'next'
import { getSessionUser } from '@/lib/session-user'
import { listInvitations, sendInvitation } from '@/lib/catalog'
import { findUserByEmail } from '@/lib/users'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await getSessionUser(req, res)
  if (!user?.isAdmin || !user.emailVerifiedAt) return res.status(403).json({ error: 'Accès administrateur requis.' })
  if (req.method === 'GET') return res.status(200).json({ invitations: await listInvitations() })
  if (req.method === 'POST') {
    const { email, accessLevel } = req.body ?? {}
    if (typeof email !== 'string' || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !['free', 'paid'].includes(accessLevel)) return res.status(400).json({ error: 'Email ou niveau d’accès invalide.' })
    if (await findUserByEmail(email)) return res.status(409).json({ error: 'Un compte existe déjà avec cette adresse.' })
    try { await sendInvitation({ email, accessLevel, invitedBy: user.id }); return res.status(201).json({ ok: true }) }
    catch (error) { const message = error instanceof Error && error.message === 'EMAIL_NOT_CONFIGURED' ? 'L’envoi email n’est pas configuré.' : 'Impossible d’envoyer l’invitation.'; return res.status(500).json({ error: message }) }
  }
  return res.status(405).json({ error: 'Méthode non autorisée.' })
}
