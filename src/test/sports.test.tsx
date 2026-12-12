import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { expect, it } from 'vitest'
import App from '../app/App'

it('logs, undoes and edits a sports session without treating missing minutes as zero', { timeout: 12000 }, async () => {
  localStorage.clear()
  window.location.hash = '#/sports'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: /football/i }))
  fireEvent.click(await screen.findByRole('button', { name: 'Undo' }))
  await waitFor(() => expect(screen.getByText('No sports sessions for this view.')).toBeTruthy())
  fireEvent.click(screen.getByRole('button', { name: '⚽ Football' }))
  await screen.findByText('Sport logged')
  fireEvent.click(await screen.findByRole('button', { name: /^Football/i }))
  const duration = await screen.findByLabelText('Minutes (optional)')
  expect((duration as HTMLInputElement).value).toBe('')
  fireEvent.change(duration, { target: { value: '45' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save session' }))
  expect(await screen.findByText(/45 min/)).toBeTruthy()
})
