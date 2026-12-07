import type { NextApiRequest, NextApiResponse } from 'next'
import { deleteUser, getUsers, publicUser, updateAccessLevel } from '@/lib/users'
import { getSessionUser } from '@/lib/session-user'

export default async function handler(req: NextApiRequest, res: NextApiResponse) {
  const admin = await getSessionUser(req, res)
  if (!admin?.isAdmin || !admin.emailVerifiedAt) return res.status(403).json({ error: 'Accès administrateur requis.' })
  if (req.method === 'GET') return res.status(200).json({ users: (await getUsers()).map(publicUser) })
  if (req.method === 'PATCH') {
    const { id, accessLevel } = req.body ?? {}
    if (typeof id !== 'string' || !['free', 'paid'].includes(accessLevel)) return res.status(400).json({ error: 'Modification invalide.' })
    await updateAccessLevel(id, accessLevel)
    const user = (await getUsers()).find((candidate) => candidate.id === id)
    return user ? res.status(200).json({ user: publicUser(user) }) : res.status(404).json({ error: 'Utilisateur introuvable.' })
  }
  if (req.method === 'DELETE') {
    const id = typeof req.query.id === 'string' ? req.query.id : ''
    if (!id) return res.status(400).json({ error: 'Identifiant utilisateur requis.' })
    const deleted = await deleteUser(id, admin.id)
    return deleted ? res.status(204).end() : res.status(400).json({ error: 'Compte introuvable ou vous ne pouvez pas supprimer votre propre compte.' })
  }
  return res.status(405).json({ error: 'Méthode non autorisée.' })
}
