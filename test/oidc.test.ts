import { test, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { useTestDb, resetDb } from './helpers/test-db'
import { getOidcConfig, resolveOidcUser } from '../lib/oidc'

type Prisma = Awaited<ReturnType<typeof useTestDb>>
let prisma: Prisma

const issuer = 'https://auth.example.org'
const fullEnv = {
  OIDC_ISSUER: issuer + '/',
  OIDC_CLIENT_ID: 'donorflow',
  OIDC_CLIENT_SECRET: 'top-secret-value',
  OIDC_NAME: 'Club Login'
}

before(async () => {
  prisma = await useTestDb()
})

beforeEach(async () => {
  await resetDb(prisma)
})

const addUser = (data: { username: string; oidcIssuer?: string; oidcSubject?: string }) =>
  prisma.user.create({ data })

test('without OIDC variables the login is not configured', () => {
  assert.equal(getOidcConfig({}), null)
})

test('empty OIDC variables count as not set', () => {
  assert.equal(getOidcConfig({ OIDC_ISSUER: '', OIDC_CLIENT_ID: ' ', OIDC_CLIENT_SECRET: '' }), null)
})

test('a partly filled configuration is off and names what is missing, not the values', t => {
  const log = t.mock.method(console, 'error', () => {})
  assert.equal(getOidcConfig({ ...fullEnv, OIDC_ISSUER: undefined }), null)
  const output = log.mock.calls.map(c => c.arguments.join(' ')).join('\n')
  assert.match(output, /OIDC_ISSUER/)
  assert.doesNotMatch(output, /top-secret-value/)
})

test('a complete configuration is returned without the trailing slash of the issuer', () => {
  assert.deepEqual(getOidcConfig(fullEnv), {
    issuer,
    clientId: 'donorflow',
    clientSecret: 'top-secret-value',
    name: 'Club Login'
  })
})

test('the button label has a default', () => {
  assert.equal(getOidcConfig({ ...fullEnv, OIDC_NAME: undefined })?.name, 'OpenID Connect')
})

test('the first login connects the user with the same username', async () => {
  const user = await addUser({ username: 'demo' })
  const found = await resolveOidcUser(prisma, { issuer, subject: 's1', username: 'demo' })
  assert.equal(found?.id, user.id)
  const saved = await prisma.user.findUniqueOrThrow({ where: { id: user.id } })
  assert.equal(saved.oidcIssuer, issuer)
  assert.equal(saved.oidcSubject, 's1')
})

test('a connected user is found by subject even when the provider changed the username', async () => {
  const user = await addUser({ username: 'demo', oidcIssuer: issuer, oidcSubject: 's1' })
  await addUser({ username: 'other' })
  const found = await resolveOidcUser(prisma, { issuer, subject: 's1', username: 'other' })
  assert.equal(found?.id, user.id)
})

test('somebody who is not listed is refused and nothing is created', async () => {
  await addUser({ username: 'demo' })
  assert.equal(await resolveOidcUser(prisma, { issuer, subject: 's2', username: 'stranger' }), null)
  assert.equal(await prisma.user.count(), 1)
})

test('a user connected to another subject is not taken over', async () => {
  const user = await addUser({ username: 'demo', oidcIssuer: issuer, oidcSubject: 's1' })
  assert.equal(await resolveOidcUser(prisma, { issuer, subject: 's2', username: 'demo' }), null)
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).oidcSubject, 's1')
})

test('the same subject from another issuer is somebody else', async () => {
  await addUser({ username: 'demo', oidcIssuer: issuer, oidcSubject: 's1' })
  assert.equal(
    await resolveOidcUser(prisma, { issuer: 'https://other.example.org', subject: 's1', username: 'demo' }),
    null
  )
})

test('usernames must match exactly and must not be empty', async () => {
  await addUser({ username: 'demo' })
  for (const username of ['Demo', 'demo ', '', undefined]) {
    assert.equal(await resolveOidcUser(prisma, { issuer, subject: 's1', username }), null)
  }
})

test('two first logins at the same time both succeed', async () => {
  const user = await addUser({ username: 'demo' })
  const identity = { issuer, subject: 's1', username: 'demo' }
  const found = await Promise.all([resolveOidcUser(prisma, identity), resolveOidcUser(prisma, identity)])
  assert.deepEqual(found.map(f => f?.id), [user.id, user.id])
})

test('a user renamed during the login is not connected', async () => {
  const { id } = await addUser({ username: 'demo' })
  // Renames the user right after the lookup by username
  const renaming = new Proxy(prisma, {
    get(target, key) {
      if (key !== 'user') return Reflect.get(target, key)
      return new Proxy(target.user, {
        get(users, method) {
          if (method !== 'updateMany') return Reflect.get(users, method)
          return async (args: Parameters<typeof users.updateMany>[0]) => {
            await users.update({ where: { id }, data: { username: 'other' } })
            return users.updateMany(args)
          }
        }
      })
    }
  })
  assert.equal(await resolveOidcUser(renaming, { issuer, subject: 's1', username: 'demo' }), null)
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id } })).oidcSubject, null)
})
