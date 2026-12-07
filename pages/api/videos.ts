import type { NextApiRequest, NextApiResponse } from 'next'
import { listVideos } from '@/lib/catalog'
import { getSessionUser } from '@/lib/session-user'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  if (req.method !== 'GET') return res.status(405).json({ error: 'Méthode non autorisée.' })
  const user = await getSessionUser(req, res)
  if (!user || !user.emailVerifiedAt) return res.status(401).json({ error: 'Connectez-vous avec une adresse vérifiée.' })
  return res.status(200).json({ videos: await listVideos() })
}
