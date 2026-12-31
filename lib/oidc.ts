import type { prisma } from './db'

type Db = typeof prisma

export type OidcConfig = {
  issuer: string
  clientId: string
  clientSecret: string
  /** Label of the login button */
  name: string
}

/**
 * Reads the OpenID Connect settings from the environment. Returns null when the
 * login is not configured, or only partly; the login page then offers the password
 * login.
 */
export function getOidcConfig(
  env: Record<string, string | undefined> = process.env
): OidcConfig | null {
  const required = {
    OIDC_ISSUER: env.OIDC_ISSUER?.trim(),
    OIDC_CLIENT_ID: env.OIDC_CLIENT_ID?.trim(),
    OIDC_CLIENT_SECRET: env.OIDC_CLIENT_SECRET?.trim()
  }
  const missing = Object.entries(required).filter(([, value]) => !value).map(([key]) => key)

  if (missing.length === Object.keys(required).length) return null
  if (missing.length > 0) {
    console.error(`OpenID Connect login is off, not set: ${missing.join(', ')}`)
    return null
  }

  return {
    issuer: required.OIDC_ISSUER!.replace(/\/+$/, ''),
    clientId: required.OIDC_CLIENT_ID!,
    clientSecret: required.OIDC_CLIENT_SECRET!,
    name: env.OIDC_NAME?.trim() || 'OpenID Connect'
  }
}

type OidcIdentity = {
  issuer: string
  subject: string
  username?: string
}

const accountFields = { id: true, username: true, name: true } as const

/**
 * Finds the DonorFlow user for an identity the provider has confirmed. Every
 * user can change everything, so nobody is created here: whoever is not listed
 * under "Users" gets null.
 *
 * The username counts only until the first login. After that the user is found
 * by issuer and subject, which the provider never gives to somebody else.
 */
export async function resolveOidcUser(db: Db, { issuer, subject, username }: OidcIdentity) {
  const findConnected = () =>
    db.user.findUnique({
      where: { oidcIssuer_oidcSubject: { oidcIssuer: issuer, oidcSubject: subject } },
      select: accountFields
    })

  const connected = await findConnected()
  if (connected || !username) return connected

  const candidate = await db.user.findUnique({ where: { username }, select: accountFields })
  if (!candidate) return null

  // The conditions keep a parallel login from being overwritten and a user who
  // was renamed since the lookup from being connected
  const { count } = await db.user.updateMany({
    where: { id: candidate.id, username, oidcSubject: null },
    data: { oidcIssuer: issuer, oidcSubject: subject }
  })
  return count === 1 ? candidate : findConnected()
}
