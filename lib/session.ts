import { getServerSession } from 'next-auth'
import { authOptions } from './auth'
import { prisma } from './db'
import { sessionIfUserExists } from './user-accounts'

/**
 * The session of the current request, or null when nobody is logged in or the
 * user was deleted. Use this in API routes instead of getServerSession().
 */
export async function getCurrentSession() {
  return sessionIfUserExists(prisma, await getServerSession(authOptions))
}
