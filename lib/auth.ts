import { NextAuthOptions } from 'next-auth'
import type { OAuthConfig } from 'next-auth/providers/oauth'
import CredentialsProvider from 'next-auth/providers/credentials'
import { prisma } from './db'
import { getOidcConfig, resolveOidcUser, type OidcConfig } from './oidc'
import { verifyPassword } from './user-accounts'

type OidcProfile = {
  sub: string
  preferred_username?: string
}

const oidcConfig = getOidcConfig()

function oidcProvider(config: OidcConfig): OAuthConfig<OidcProfile> {
  return {
    id: 'oidc',
    name: config.name,
    type: 'oauth',
    wellKnown: `${config.issuer}/.well-known/openid-configuration`,
    clientId: config.clientId,
    clientSecret: config.clientSecret,
    authorization: { params: { scope: 'openid profile' } },
    checks: ['pkce', 'state', 'nonce'],
    idToken: true,
    userinfo: {
      // Providers may leave the username out of the ID token. Handing over the
      // whole token set lets the client compare the subject of both answers.
      request: ({ client, tokens }) =>
        client.userinfo<OidcProfile>(tokens as Parameters<typeof client.userinfo>[0])
    },
    profile: profile => ({ id: profile.sub })
  }
}

export const authOptions: NextAuthOptions = {
  providers: [
    CredentialsProvider({
      name: 'Credentials',
      credentials: {
        username: { label: 'Benutzername', type: 'text' },
        password: { label: 'Passwort', type: 'password' }
      },
      async authorize(credentials) {
        if (!credentials?.username || !credentials?.password) {
          return null
        }

        const user = await verifyPassword(prisma, credentials.username, credentials.password)
        if (!user) {
          return null
        }

        return {
          id: user.id,
          name: user.name || user.username,
          email: user.username
        }
      }
    }),
    ...(oidcConfig ? [oidcProvider(oidcConfig)] : [])
  ],
  session: {
    strategy: 'jwt'
  },
  pages: {
    signIn: '/login',
    signOut: '/login',
    error: '/login'
  },
  callbacks: {
    async signIn({ account, profile }) {
      if (account?.provider !== 'oidc') return true
      if (!oidcConfig) return false

      const username = (profile as Partial<Record<string, unknown>> | undefined)?.preferred_username
      try {
        const user = await resolveOidcUser(prisma, {
          issuer: oidcConfig.issuer,
          subject: account.providerAccountId,
          username: typeof username === 'string' ? username : undefined
        })
        if (!user) {
          console.warn('OpenID Connect login refused: no matching user in DonorFlow')
        }
        return user !== null
      } catch (error) {
        // NextAuth would not log this and would show the message in the address
        console.error('OpenID Connect login failed:', error)
        return '/login?error=Callback'
      }
    },
    async jwt({ token, user, account }) {
      if (account?.provider === 'oidc') {
        // `user` describes the provider account here. The session needs the
        // DonorFlow user, whom signIn has just connected to it.
        const listed = oidcConfig && await resolveOidcUser(prisma, {
          issuer: oidcConfig.issuer,
          subject: account.providerAccountId
        })
        if (!listed) throw new Error('No DonorFlow user for this OpenID Connect login')
        return { id: listed.id, sub: listed.id, name: listed.name || listed.username, email: listed.username }
      }
      if (user) {
        token.id = user.id
      }
      return token
    },
    async session({ session, token }) {
      if (session.user) {
        session.user.id = token.id as string
      }
      return session
    }
  }
}
