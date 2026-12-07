import type { NextApiRequest, NextApiResponse } from 'next'
import { consumeVerification } from '@/lib/email-verification'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Méthode non autorisée.' })
  const token = typeof req.body?.token === 'string' ? req.body.token : ''
  if (!/^[a-f0-9]{64}$/.test(token)) return res.status(400).json({ error: 'Lien invalide.' })
  const valid = await consumeVerification(token)
  if (!valid) return res.status(410).json({ error: 'Ce lien est invalide ou a expiré. Demandez un nouvel email de confirmation.' })
  return res.status(200).json({ verified: true })
}
