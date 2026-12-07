import type { NextApiRequest, NextApiResponse } from 'next'
import { addVideo, deleteVideo, listVideos } from '@/lib/catalog'
import { getSessionUser } from '@/lib/session-user'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const user = await getSessionUser(req, res)
  if (!user?.isAdmin || !user.emailVerifiedAt) return res.status(403).json({ error: 'Accès administrateur requis.' })
  if (req.method === 'GET') return res.status(200).json({ videos: await listVideos() })
  if (req.method === 'POST') {
    const { url, title, description } = req.body ?? {}
    if (typeof url !== 'string' || (title !== undefined && typeof title !== 'string') || (description !== undefined && typeof description !== 'string')) return res.status(400).json({ error: 'Lien invalide.' })
    try { return res.status(201).json({ video: await addVideo({ url, title, description, createdBy: user.id }) }) }
    catch (error) { return res.status(400).json({ error: error instanceof Error && error.message === 'INVALID_VIDEO_URL' ? 'Ajoutez un lien YouTube valide.' : error instanceof Error && error.message === 'VIDEO_EXISTS' ? 'Cette vidéo est déjà dans le catalogue.' : 'Impossible d’ajouter cette vidéo.' }) }
  }
  if (req.method === 'DELETE') {
    const id = typeof req.query.id === 'string' ? req.query.id : ''
    if (!id) return res.status(400).json({ error: 'Identifiant vidéo requis.' })
    return (await deleteVideo(id)) ? res.status(204).end() : res.status(404).json({ error: 'Vidéo introuvable.' })
  }
  return res.status(405).json({ error: 'Méthode non autorisée.' })
}
