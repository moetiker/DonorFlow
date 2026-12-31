import { compare } from 'bcryptjs'
import type { User } from '@prisma/client'
import type { prisma } from './db'

type Db = typeof prisma

/** What the API may tell about a user: how they log in, never the hash or the provider id. */
export function toPublicUser(user: User) {
  return {
    id: user.id,
    username: user.username,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    hasPassword: user.passwordHash !== null,
    oidcConnected: user.oidcSubject !== null
  }
}

/** Returns the user when the password is right. Users without one are always refused. */
export async function verifyPassword(db: Db, username: string, password: string) {
  const user = await db.user.findUnique({ where: { username } })
  if (!user?.passwordHash) return null
  if (!(await compare(password, user.passwordHash))) return null
  return { id: user.id, username: user.username, name: user.name }
}

type AccountChanges = {
  username?: string
  name?: string | null
  passwordHash?: string
}

/**
 * Saves changes to a user. A new username may mean another person, so it
 * removes the connection to the OpenID Connect provider; the next provider
 * login connects again by the new username.
 */
export async function updateUserAccount(db: Db, id: string, changes: AccountChanges) {
  return db.$transaction(async tx => {
    const current = await tx.user.findUniqueOrThrow({ where: { id } })
    const renamed = changes.username !== undefined && changes.username !== current.username
    return tx.user.update({
      where: { id },
      data: { ...changes, ...(renamed && { oidcIssuer: null, oidcSubject: null }) }
    })
  })
}

/** Returns the key of the message in `users` that says why a user cannot be deleted, or null. */
export async function deletionBlocker(db: Db, id: string, currentUserId: string | undefined) {
  if ((await db.user.count()) <= 1) return 'cannotDeleteLastUser'
  if (id === currentUserId) return 'cannotDeleteSelf'

  // Without a password user nobody could log in while the provider is down
  const othersWithPassword = await db.user.count({
    where: { id: { not: id }, passwordHash: { not: null } }
  })
  if (othersWithPassword === 0) {
    const user = await db.user.findUnique({ where: { id }, select: { passwordHash: true } })
    if (user?.passwordHash) return 'cannotDeleteLastPasswordUser'
  }
  return null
}

/**
 * Removes the password of a user, who can then only log in through the OpenID
 * Connect provider. Returns the key of the message in `users` that says why
 * this is not possible, or null when it is done.
 */
export async function removePassword(db: Db, id: string, oidcConfigured: boolean) {
  if (!oidcConfigured) return 'cannotRemovePasswordWithoutOidc'

  return db.$transaction(async tx => {
    // Without a password user nobody could log in while the provider is down
    const othersWithPassword = await tx.user.count({
      where: { id: { not: id }, passwordHash: { not: null } }
    })
    if (othersWithPassword === 0) return 'cannotRemoveLastPassword'

    await tx.user.update({ where: { id }, data: { passwordHash: null } })
    return null
  })
}

/**
 * Sessions live in a signed cookie, so deleting or renaming a user does not end
 * them. Returns null for the session of somebody who is no longer listed. The
 * session keeps the username as `email`; a different one now may mean that the
 * entry was given to another person.
 */
export async function sessionIfUserExists<S extends { user?: { id?: string; email?: string | null } }>(
  db: Db,
  session: S | null
): Promise<S | null> {
  const id = session?.user?.id
  if (!id) return null
  const user = await db.user.findUnique({ where: { id }, select: { username: true } })
  return user && user.username === session.user?.email ? session : null
}
