import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/db'
import { withApiRoute } from '@/lib/api-helpers'
import { getOidcConfig } from '@/lib/oidc'
import { removePassword } from '@/lib/user-accounts'
import { getLocaleFromRequest, getMessages } from '@/lib/validation'

/** Removes the password, so that the user can only log in through the provider. */
export const DELETE = withApiRoute(async (
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) => {
  const { id: userId } = await params

  const blocker = await removePassword(prisma, userId, getOidcConfig() !== null)
  if (blocker) {
    const messages = await getMessages(getLocaleFromRequest(request))
    return NextResponse.json({ error: messages.users?.[blocker] || blocker }, { status: 400 })
  }

  return NextResponse.json({ success: true })
})
