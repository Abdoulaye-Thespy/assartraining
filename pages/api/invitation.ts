import type { NextApiRequest, NextApiResponse } from 'next'
import { getInvitation } from '@/lib/catalog'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée.' })
  const token = typeof req.query.token === 'string' ? req.query.token : ''
  if (!/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ valid: false })
  const invitation = await getInvitation(token)
  if (!invitation) return res.status(200).json({ valid: false })
  return res.status(200).json({ valid: true, email: invitation.email, accessLevel: invitation.accessLevel, expiresAt: invitation.expiresAt })
}
