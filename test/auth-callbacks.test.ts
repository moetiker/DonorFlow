import { test, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { useTestDb, resetDb } from './helpers/test-db'

type Prisma = Awaited<ReturnType<typeof useTestDb>>
type Callbacks = NonNullable<typeof import('../lib/auth').authOptions.callbacks>
let prisma: Prisma
let signIn: NonNullable<Callbacks['signIn']>
let jwt: NonNullable<Callbacks['jwt']>

before(async () => {
  prisma = await useTestDb()
  // lib/auth reads the configuration at import time
  process.env.OIDC_ISSUER = 'https://auth.example.org'
  process.env.OIDC_CLIENT_ID = 'donorflow'
  process.env.OIDC_CLIENT_SECRET = 'secret'
  const { authOptions } = await import('../lib/auth')
  signIn = authOptions.callbacks!.signIn!
  jwt = authOptions.callbacks!.jwt!
})

beforeEach(async () => {
  await resetDb(prisma)
})

const account = { provider: 'oidc', type: 'oauth' as const, providerAccountId: 's1' }
const login = (preferred_username: unknown) =>
  signIn({
    user: { id: 's1' },
    account,
    profile: { sub: 's1', preferred_username } as Parameters<typeof signIn>[0]['profile']
  })

test('a listed person gets a session of their DonorFlow user', async () => {
  const user = await prisma.user.create({ data: { username: 'demo', name: 'Demo User' } })
  assert.equal(await login('demo'), true)
  assert.deepEqual(await jwt({ token: { sub: 's1' }, user: { id: 's1' }, account }), {
    id: user.id,
    sub: user.id,
    name: 'Demo User',
    email: 'demo'
  })
})

test('somebody who is not listed is refused', async t => {
  t.mock.method(console, 'warn', () => {})
  await prisma.user.create({ data: { username: 'demo' } })
  assert.equal(await login('stranger'), false)
})

test('a username that is no text is refused', async t => {
  t.mock.method(console, 'warn', () => {})
  await prisma.user.create({ data: { username: 'demo' } })
  assert.equal(await login({ contains: 'd' }), false)
})

test('a failing database is logged and does not reach the address bar', async t => {
  const log = t.mock.method(console, 'error', () => {})
  await prisma.$executeRawUnsafe('ALTER TABLE "User" RENAME TO "Moved"')
  try {
    assert.equal(await login('demo'), '/login?error=Callback')
    assert.equal(log.mock.callCount(), 1)
  } finally {
    await prisma.$executeRawUnsafe('ALTER TABLE "Moved" RENAME TO "User"')
  }
})
