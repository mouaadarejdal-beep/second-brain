import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import App from '../app/App'
import { accountClient, supabase } from '../lib/supabase'
import { todayKey } from '../lib/dates'

const accounts = vi.hoisted(() => ({
  a: { id: '10000000-0000-4000-8000-000000000001', email: 'alice@example.test', title: 'Alice private task' },
  b: { id: '10000000-0000-4000-8000-000000000002', email: 'bob@example.test', title: 'Bob private task' },
}))

const backend = vi.hoisted(() => ({
  tasks: [] as { id: string; user_id: string; title: string; scheduled_date: string; done: boolean }[],
  reads: [] as { tokenOwner: string; filterOwner: string | null }[],
  writes: [] as { path: string; tokenOwner: string }[],
  confirmationRequests: [] as string[],
}))

vi.mock('../lib/supabase', async (importOriginal) => {
  const { createAccountClient } = await importOriginal<typeof import('../lib/supabase')>()
  const { createClient } = await import('@supabase/supabase-js')
  const identity = (id: string) => Object.values(accounts).find((account) => account.id === id)
  const projectUrl = 'https://access-fixture.example.test'
  const publicKey = 'test-publishable-key'
  const payload = (part: object) => btoa(JSON.stringify(part)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  const network: typeof fetch = async (input, init) => {
    const url = new URL(String(input))
    const method = init?.method ?? 'GET'
    const body = init?.body ? JSON.parse(String(init.body)) : null
    const answer = (value: unknown, status = 200) => Response.json(value, { status })
    if (url.pathname === '/auth/v1/signup') {
      backend.confirmationRequests.push(body.email)
      return answer({ id: '10000000-0000-4000-8000-000000000003', email: body.email, aud: 'authenticated' })
    }
    if (url.pathname === '/auth/v1/token') {
      const account = Object.values(accounts).find(({ email }) => email === body.email)
      if (!account || body.password !== 'test-password') return answer({ message: 'Invalid credentials', code: 'invalid_credentials' }, 400)
      const expires = Math.floor(Date.now() / 1000) + 3600
      return answer({
        access_token: `${payload({ alg: 'HS256', typ: 'JWT' })}.${payload({ sub: account.id, exp: expires })}.fixture`,
        refresh_token: `refresh-${account.id}`, expires_in: 3600, expires_at: expires, token_type: 'bearer',
        user: { id: account.id, email: account.email, aud: 'authenticated', role: 'authenticated', app_metadata: {}, user_metadata: {} },
      })
    }
    const token = new Headers(init?.headers).get('authorization')?.split('.')[1]
    const owner = token ? identity(JSON.parse(atob(token.replaceAll('-', '+').replaceAll('_', '/'))).sub)?.id : undefined
    if (!owner) return answer({ message: 'Authentication required' }, 401)
    if (url.pathname === '/auth/v1/logout') return new Response(null, { status: 204 })
    if (!url.pathname.startsWith('/rest/v1/')) return answer({ message: 'Unexpected test request' }, 500)
    if (method === 'GET') {
      const filterOwner = url.searchParams.get('user_id')
      backend.reads.push({ tokenOwner: owner, filterOwner })
      const rows = url.pathname === '/rest/v1/tasks' ? backend.tasks.filter((row) => row.user_id === owner) : []
      const offset = Number(url.searchParams.get('offset') ?? 0)
      const limit = Number(url.searchParams.get('limit') ?? rows.length)
      return answer(rows.filter((row) => !filterOwner || filterOwner === `eq.${row.user_id}`).slice(offset, offset + limit))
    }
    backend.writes.push({ path: url.pathname, tokenOwner: owner })
    if (url.pathname !== '/rest/v1/tasks' || method !== 'POST') return answer({ message: 'Unexpected test write' }, 500)
    if (body?.user_id !== owner) return answer({ message: 'Workspace mismatch', code: '42501' }, 403)
    backend.tasks.push(body)
    return new Response(null, { status: 201 })
  }
  const client = createClient(projectUrl, publicKey, { global: { fetch: network }, auth: { autoRefreshToken: false, detectSessionInUrl: false } })
  return { supabase: client, cloudEnabled: true, accountClient: (owner: string) => createAccountClient(client, projectUrl, publicKey, owner, network) }
})

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  window.location.hash = '#/todo'
  backend.reads.length = 0
  backend.writes.length = 0
  backend.confirmationRequests.length = 0
  backend.tasks = Object.values(accounts).map(({ id, title }) => ({
    id: `${id}-task`, user_id: id, title, scheduled_date: todayKey(), done: false,
  }))
})

afterEach(async () => {
  cleanup()
  await supabase!.auth.signOut({ scope: 'local' })
})

async function signIn(email: string) {
  fireEvent.change(await screen.findByLabelText('Email'), { target: { value: email } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))
}

async function settings() {
  fireEvent.click(await screen.findByRole('button', { name: 'Settings' }))
  return screen.findByRole('dialog', { name: 'Settings' })
}

async function openTodo() {
  fireEvent.click((await screen.findAllByRole('link', { name: 'To-do' }))[0])
  await screen.findByRole('heading', { name: 'To-do' })
}

async function captureTask(title: string) {
  fireEvent.click(await screen.findByRole('button', { name: 'Quick capture' }))
  const dialog = await screen.findByRole('dialog', { name: 'Quick capture' })
  fireEvent.change(within(dialog).getByLabelText('Task title'), { target: { value: title } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Save task' }))
  await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Quick capture' })).toBeNull())
}

it('keeps two signed-in accounts, demo edits, and on-device records isolated in one browser', async () => {
  const localTitle = 'Existing on-device task'
  const original = JSON.stringify({ tasks: [{ id: 'device-task', title: localTitle, scheduled_date: todayKey(), done: false }] })
  localStorage.setItem('sb.data.v1', original)
  render(<App />)
  await signIn(accounts.a.email)
  expect(await screen.findByText(accounts.a.title)).toBeTruthy()
  expect(screen.queryByText(accounts.b.title)).toBeNull()
  expect(screen.queryByText(localTitle)).toBeNull()
  await captureTask('Alice saved task')
  expect(await screen.findByText('Alice saved task')).toBeTruthy()
  expect(backend.tasks.find((task) => task.title === 'Alice saved task')?.user_id).toBe(accounts.a.id)
  const settingsA = await settings()
  expect(within(settingsA).getByText(accounts.a.email)).toBeTruthy()
  fireEvent.click(within(settingsA).getByRole('button', { name: 'Sign out' }))
  await screen.findByRole('button', { name: 'Sign in' })
  expect(screen.queryByText(accounts.a.title)).toBeNull()

  await signIn(accounts.b.email)
  await openTodo()
  expect(await screen.findByText(accounts.b.title)).toBeTruthy()
  expect(screen.queryByText(accounts.a.title)).toBeNull()
  expect(screen.queryByText('Alice saved task')).toBeNull()
  expect(screen.queryByText(localTitle)).toBeNull()
  const personalWrites = backend.writes.length

  fireEvent.click(within(await settings()).getByRole('button', { name: 'Open demo' }))
  await openTodo()
  expect(await screen.findByText('Review lecture notes')).toBeTruthy()
  expect(screen.queryByText(accounts.b.title)).toBeNull()
  await captureTask('Discard this demo task')
  expect(await screen.findByText('Discard this demo task')).toBeTruthy()
  const demoSettings = await settings()
  fireEvent.click(within(demoSettings).getByRole('button', { name: 'Reset demo' }))
  fireEvent.click(within(demoSettings).getByRole('button', { name: 'Restore sample data' }))
  await openTodo()
  expect(await screen.findByText('Review lecture notes')).toBeTruthy()
  expect(screen.queryByText('Discard this demo task')).toBeNull()
  expect(backend.writes).toHaveLength(personalWrites)
  expect(localStorage.getItem('sb.data.v1')).toBe(original)

  fireEvent.click(screen.getByRole('button', { name: 'Exit demo' }))
  await openTodo()
  expect(await screen.findByText(accounts.b.title)).toBeTruthy()
  fireEvent.click(within(await settings()).getByRole('button', { name: 'Use on this device' }))
  await openTodo()
  expect(await screen.findByText(localTitle)).toBeTruthy()
  expect(screen.queryByText(accounts.a.title)).toBeNull()
  expect(screen.queryByText(accounts.b.title)).toBeNull()
  fireEvent.click(within(await settings()).getByRole('button', { name: 'Open account access' }))
  const settingsB = await settings()
  fireEvent.click(within(settingsB).getByRole('button', { name: 'Sign out' }))
  await signIn(accounts.a.email)
  await openTodo()
  expect(await screen.findByText('Alice saved task')).toBeTruthy()
  expect(screen.queryByText(accounts.b.title)).toBeNull()
  expect(new Set(backend.reads.map(({ tokenOwner }) => tokenOwner))).toEqual(new Set([accounts.a.id, accounts.b.id]))
  expect(backend.reads.every(({ tokenOwner, filterOwner }) => filterOwner === `eq.${tokenOwner}`)).toBe(true)
}, 30_000)

it('rejects work queued by a previous account at request time', async () => {
  await supabase!.auth.signInWithPassword({ email: accounts.a.email, password: 'test-password' })
  const previous = accountClient(accounts.a.id)
  await supabase!.auth.signInWithPassword({ email: accounts.b.email, password: 'test-password' })
  const result = await previous.rpc('log_sport', {})
  expect(result.error?.message).toContain('no longer signed in')
  expect(backend.writes).toEqual([])
})

it('offers account creation and confirmation without exposing a workspace', async () => {
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Create an account' }))
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'new@example.test' } })
  fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'test-password' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
  expect((await screen.findByRole('status')).textContent).toContain('Check your email')
  expect(backend.confirmationRequests).toEqual(['new@example.test'])
  expect(backend.reads).toEqual([])
})
