// Smoke tests through the real app in local (on-device) mode.

import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import App from '../app/App'

beforeEach(() => {
  localStorage.clear()
  window.location.hash = '#/home'
})

describe('Second Brain (local mode)', () => {
  it('boots to Home with an empty day', async () => {
    render(<App />)
    expect(await screen.findByText(/today’s focus/i)).toBeTruthy()
    expect(await screen.findByPlaceholderText(/add a task for today/i)).toBeTruthy()
  })

  it('adds a task and completes the day at 100%', async () => {
    render(<App />)
    const input = await screen.findByPlaceholderText(/add a task for today/i)
    fireEvent.change(input, { target: { value: 'Ship the final version' } })
    fireEvent.submit(input.closest('form')!)

    const checkbox = await screen.findByRole('checkbox', { name: 'Ship the final version' })
    fireEvent.click(checkbox)

    expect(await screen.findByText('100%')).toBeTruthy()
    expect(await screen.findByText(/perfect day/i)).toBeTruthy()
  })

  it('captures an idea via the FAB and shows it in Ideas', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /quick capture/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Idea' }))
    const box = await screen.findByPlaceholderText(/what’s on your mind\?/i)
    fireEvent.change(box, { target: { value: 'Amber flame everywhere' } })
    fireEvent.click(screen.getByRole('button', { name: /save idea/i }))

    fireEvent.click(screen.getAllByRole('link', { name: /ideas/i })[0])
    expect(await screen.findByText('Amber flame everywhere')).toBeTruthy()
  })

  it('converts an idea to a task — the idea stays in the inbox', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /quick capture/i }))
    fireEvent.click(await screen.findByRole('button', { name: 'Idea' }))
    const box = await screen.findByPlaceholderText(/what’s on your mind\?/i)
    fireEvent.change(box, { target: { value: 'Plan the launch' } })
    fireEvent.click(screen.getByRole('button', { name: /save idea/i }))

    fireEvent.click(screen.getAllByRole('link', { name: /ideas/i })[0])
    await screen.findByText('Plan the launch')

    fireEvent.click(screen.getByRole('button', { name: /task/i }))
    const date = screen.getByLabelText(/task on/i)
    fireEvent.change(date, { target: { value: '2030-01-01' } })
    fireEvent.click(screen.getByRole('button', { name: /create task/i }))

    // the idea remains, now badged as converted; the convert button is gone
    expect(await screen.findByText('Plan the launch')).toBeTruthy()
    expect(screen.queryByRole('button', { name: /^task$/i })).toBeNull()
  })

  it('adds a routine that materializes as an editable task today', async () => {
    render(<App />)
    fireEvent.click(await screen.findByRole('button', { name: /manage routines/i }))
    const input = await screen.findByPlaceholderText(/new routine/i)
    fireEvent.change(input, { target: { value: 'Morning stretch' } })
    fireEvent.submit(input.closest('form')!)

    // instance appears in the Routines section as a checkable task
    const checkbox = await screen.findByRole('checkbox', { name: 'Morning stretch' })
    fireEvent.click(checkbox)
    expect(await screen.findByText('100%')).toBeTruthy()
  })

  it('creates a project with steps on the Plan page', async () => {
    render(<App />)
    fireEvent.click((await screen.findAllByRole('link', { name: /plan/i }))[0])
    fireEvent.click(await screen.findByRole('button', { name: /new project/i }))
    const name = await screen.findByPlaceholderText(/what are you building\?/i)
    fireEvent.change(name, { target: { value: 'Second Brain v2' } })
    fireEvent.click(screen.getByRole('button', { name: /^create$/i }))

    const stepInput = await screen.findByPlaceholderText(/add a step/i)
    fireEvent.change(stepInput, { target: { value: 'Design the schema' } })
    fireEvent.submit(stepInput.closest('form')!)

    const stepBox = await screen.findByRole('checkbox', { name: 'Design the schema' })
    fireEvent.click(stepBox)
    expect(await screen.findByText('1/1')).toBeTruthy()
  })
})
