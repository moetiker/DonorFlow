import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { withApiRoute } from '@/lib/api-helpers'
import { getCurrentSession } from '@/lib/session'
import { deletionBlocker, toPublicUser, updateUserAccount } from '@/lib/user-accounts'
import bcrypt from 'bcryptjs'
import { updateUserSchema, validateRequestI18n, getLocaleFromRequest, getMessages } from '@/lib/validation'

export const PUT = withApiRoute(async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id: userId } = await params
  const body = await request.json()

  // Extract locale from Accept-Language header
  const locale = getLocaleFromRequest(request)

  // Validate request body with i18n
  const validation = await validateRequestI18n(updateUserSchema, body, locale)
  if (!validation.success) {
    return NextResponse.json({ error: validation.error }, { status: 400 })
  }

  const { username, password, name } = validation.data

  // Check if username is taken by another user
  if (username) {
    const existingUser = await prisma.user.findFirst({
      where: {
        username,
        id: { not: userId }
      }
    })

    if (existingUser) {
      const messages = await getMessages(locale)
      return NextResponse.json(
        { error: messages.users?.usernameAlreadyTaken || 'Username is already taken' },
        { status: 400 }
      )
    }
  }

  const user = await updateUserAccount(prisma, userId, {
    username,
    ...(name !== undefined && { name: name || null }),
    // Only update password if provided
    ...(password && { passwordHash: await bcrypt.hash(password, 10) })
  })

  return NextResponse.json(toPublicUser(user))
})

export const DELETE = withApiRoute(async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id: userId } = await params

  // Extract locale from Accept-Language header
  const locale = getLocaleFromRequest(request)
  const messages = await getMessages(locale)

  // Compare on the session's user id (set by the jwt callback) - the display
  // name is not unique and can even be another user's username.
  const session = await getCurrentSession()
  const blocker = await deletionBlocker(prisma, userId, session?.user?.id)
  if (blocker) {
    return NextResponse.json({ error: messages.users?.[blocker] || blocker }, { status: 400 })
  }

  await prisma.user.delete({
    where: { id: userId }
  })

  return NextResponse.json({ success: true })
})
