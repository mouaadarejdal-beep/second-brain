// Smoke tests through the real app in local (on-device) mode.

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../app/App'

beforeEach(() => {
  localStorage.clear()
  window.location.hash = ''
})

describe('Second Brain (local mode)', () => {
  it('boots to Home with an empty day', async () => {
    render(<App />)
    expect(await screen.findByText(/today/i)).toBeTruthy()
    expect(await screen.findByPlaceholderText(/add a task for today/i)).toBeTruthy()
  })

  it('adds a task and completes the day at 100%', async () => {
    render(<App />)
    const input = await screen.findByPlaceholderText(/add a task for today/i)
    fireEvent.change(input, { target: { value: 'Ship the final version' } })
    fireEvent.submit(input.closest('form')!)

    // task appears; completes via its checkbox
    const checkbox = await screen.findByRole('checkbox', { name: 'Ship the final version' })
    fireEvent.click(checkbox)

    expect(await screen.findByText('100%')).toBeTruthy()
    expect(await screen.findByText(/perfect day/i)).toBeTruthy()
  })

  it('captures an idea via the FAB and shows it in Ideas', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /capture an idea/i }))
    const box = await screen.findByPlaceholderText(/what’s on your mind\?/i)
    fireEvent.change(box, { target: { value: 'Amber flame everywhere' } })
    fireEvent.click(screen.getByRole('button', { name: /save idea/i }))

    // navigate to Ideas (first matching nav link)
    fireEvent.click(screen.getAllByRole('link', { name: /ideas/i })[0])
    expect(await screen.findByText('Amber flame everywhere')).toBeTruthy()
  })

  it('converts an idea into a task scheduled for a future date', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /capture an idea/i }))
    const box = await screen.findByPlaceholderText(/what’s on your mind\?/i)
    fireEvent.change(box, { target: { value: 'Plan the launch' } })
    fireEvent.click(screen.getByRole('button', { name: /save idea/i }))

    fireEvent.click(screen.getAllByRole('link', { name: /ideas/i })[0])
    await screen.findByText('Plan the launch')

    fireEvent.click(screen.getByRole('button', { name: /task/i }))
    const date = screen.getByLabelText(/schedule for/i)
    fireEvent.change(date, { target: { value: '2030-01-01' } })
    fireEvent.click(screen.getByRole('button', { name: /^schedule$/i }))

    // converted → out of the inbox
    expect(screen.queryByText('Plan the launch')).toBeNull()
  })
})
