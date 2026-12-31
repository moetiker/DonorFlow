import { test, before, beforeEach } from 'node:test'
import assert from 'node:assert/strict'
import { hash } from 'bcryptjs'
import { useTestDb, resetDb } from './helpers/test-db'
import {
  deletionBlocker,
  removePassword,
  sessionIfUserExists,
  toPublicUser,
  updateUserAccount,
  verifyPassword
} from '../lib/user-accounts'

type Prisma = Awaited<ReturnType<typeof useTestDb>>
let prisma: Prisma

before(async () => {
  prisma = await useTestDb()
})

beforeEach(async () => {
  await resetDb(prisma)
})

const connection = { oidcIssuer: 'https://auth.example.org', oidcSubject: 's1' }

test('the right password logs in', async () => {
  const user = await prisma.user.create({
    data: { username: 'demo', name: 'Demo User', passwordHash: await hash('secret1', 4) }
  })
  assert.deepEqual(await verifyPassword(prisma, 'demo', 'secret1'), {
    id: user.id,
    username: 'demo',
    name: 'Demo User'
  })
})

test('a wrong password or an unknown user is refused', async () => {
  await prisma.user.create({ data: { username: 'demo', passwordHash: await hash('secret1', 4) } })
  assert.equal(await verifyPassword(prisma, 'demo', 'wrong'), null)
  assert.equal(await verifyPassword(prisma, 'nobody', 'secret1'), null)
})

test('a user without a password cannot log in with one', async () => {
  await prisma.user.create({ data: { username: 'demo' } })
  assert.equal(await verifyPassword(prisma, 'demo', ''), null)
  assert.equal(await verifyPassword(prisma, 'demo', 'anything'), null)
})

test('a new username removes the connection to the provider', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo', ...connection } })
  await updateUserAccount(prisma, id, { username: 'other' })
  const saved = await prisma.user.findUniqueOrThrow({ where: { id } })
  assert.equal(saved.username, 'other')
  assert.equal(saved.oidcIssuer, null)
  assert.equal(saved.oidcSubject, null)
})

test('other changes keep the connection', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo', ...connection } })
  await updateUserAccount(prisma, id, { username: 'demo', name: 'New Name', passwordHash: 'h' })
  const saved = await prisma.user.findUniqueOrThrow({ where: { id } })
  assert.equal(saved.name, 'New Name')
  assert.equal(saved.passwordHash, 'h')
  assert.equal(saved.oidcSubject, 's1')
})

test('the only user cannot be deleted', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo', passwordHash: 'h' } })
  assert.equal(await deletionBlocker(prisma, id, 'somebody'), 'cannotDeleteLastUser')
})

test('nobody deletes themselves', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo', passwordHash: 'h' } })
  await prisma.user.create({ data: { username: 'second', passwordHash: 'h' } })
  assert.equal(await deletionBlocker(prisma, id, id), 'cannotDeleteSelf')
})

test('the last user with a password cannot be deleted', async () => {
  const withPassword = await prisma.user.create({ data: { username: 'demo', passwordHash: 'h' } })
  const without = await prisma.user.create({ data: { username: 'second', ...connection } })
  assert.equal(
    await deletionBlocker(prisma, withPassword.id, without.id),
    'cannotDeleteLastPasswordUser'
  )
  assert.equal(await deletionBlocker(prisma, without.id, withPassword.id), null)
})

test('a user with a password can be deleted while another one has a password', async () => {
  const first = await prisma.user.create({ data: { username: 'demo', passwordHash: 'h' } })
  const second = await prisma.user.create({ data: { username: 'second', passwordHash: 'h' } })
  assert.equal(await deletionBlocker(prisma, first.id, second.id), null)
})

test('a removed password no longer logs in, the connection stays', async () => {
  await prisma.user.create({ data: { username: 'second', passwordHash: 'h' } })
  const { id } = await prisma.user.create({
    data: { username: 'demo', passwordHash: await hash('secret1', 4), ...connection }
  })
  assert.equal(await removePassword(prisma, id, true), null)
  assert.equal(await verifyPassword(prisma, 'demo', 'secret1'), null)
  const saved = await prisma.user.findUniqueOrThrow({ where: { id } })
  assert.equal(saved.passwordHash, null)
  assert.equal(saved.oidcSubject, 's1')
})

test('the last password cannot be removed', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo', passwordHash: 'h', ...connection } })
  await prisma.user.create({ data: { username: 'second' } })
  assert.equal(await removePassword(prisma, id, true), 'cannotRemoveLastPassword')
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id } })).passwordHash, 'h')
})

test('without a provider no password can be removed', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo', passwordHash: 'h' } })
  await prisma.user.create({ data: { username: 'second', passwordHash: 'h' } })
  assert.equal(await removePassword(prisma, id, false), 'cannotRemovePasswordWithoutOidc')
  assert.equal((await prisma.user.findUniqueOrThrow({ where: { id } })).passwordHash, 'h')
})

test('a session ends with its user', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo' } })
  const session = { user: { id, email: 'demo' }, expires: 'later' }
  assert.equal(await sessionIfUserExists(prisma, session), session)
  await prisma.user.delete({ where: { id } })
  assert.equal(await sessionIfUserExists(prisma, session), null)
  assert.equal(await sessionIfUserExists(prisma, { user: {} }), null)
  assert.equal(await sessionIfUserExists(prisma, null), null)
})

test('a session ends when the username changes, the entry may belong to somebody else now', async () => {
  const { id } = await prisma.user.create({ data: { username: 'demo' } })
  const session = { user: { id, email: 'demo' } }
  await updateUserAccount(prisma, id, { username: 'other' })
  assert.equal(await sessionIfUserExists(prisma, session), null)
})

test('the API shows how a user logs in, but no hash and no provider id', async () => {
  const user = await prisma.user.create({
    data: { username: 'demo', name: 'Demo User', passwordHash: 'h', ...connection }
  })
  assert.deepEqual(toPublicUser(user), {
    id: user.id,
    username: 'demo',
    name: 'Demo User',
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
    hasPassword: true,
    oidcConnected: true
  })
})
