import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, it } from 'vitest'
import App from '../app/App'
import { addDays, todayKey } from '../lib/dates'

beforeEach(() => {
  localStorage.clear()
  sessionStorage.clear()
  localStorage.setItem('sb.data.v1', JSON.stringify({
    tags: [{ id: 'work', name: 'Office', color: '#000' }],
    tasks: [{ id: 'one', title: 'Proposal', notes: 'Check price', scheduled_date: todayKey(), tag_id: 'work', done: false, created_at: '' }],
  }))
})

it('edits the priority directly and lets you cancel a deletion without losing changes', async () => {
  window.location.hash = '#/'
  render(<App />)
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Proposal' }))
  fireEvent.change(await screen.findByLabelText('Task title'), { target: { value: 'Final proposal' } })
  fireEvent.click(screen.getByText('Delete task'))
  fireEvent.click(screen.getByText('Keep task'))
  fireEvent.click(screen.getByText('Save changes'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(await screen.findByRole('button', { name: 'Edit Final proposal' })).toBeTruthy()
  fireEvent.click(screen.getAllByRole('link', { name: 'To-do' })[0])
  expect(await screen.findByRole('checkbox', { name: 'Final proposal' })).toBeTruthy()
})

it('finds tasks by notes and tags and schedules new Upcoming tasks for tomorrow', async () => {
  window.location.hash = '#/todo'
  render(<App />)
  const search = await screen.findByLabelText('Search tasks')
  for (const value of ['PRICE', ' Office ', 'propo']) {
    fireEvent.change(search, { target: { value } })
    expect(screen.getByRole('checkbox', { name: 'Proposal' })).toBeTruthy()
  }
  fireEvent.change(search, { target: { value: 'unrelated' } })
  expect(screen.getByText('No matching tasks in this view.')).toBeTruthy()
  fireEvent.change(search, { target: { value: '' } })
  fireEvent.click(screen.getByText('Upcoming'))
  await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Proposal' })).toBeNull())
  fireEvent.click(screen.getByText('Add task'))
  expect((await screen.findByLabelText('Scheduled for') as HTMLInputElement).value).toBe(addDays(todayKey(), 1))
  fireEvent.change(screen.getByLabelText('Task title'), { target: { value: 'Collect feedback' } })
  fireEvent.click(screen.getByText('Save task'))
  expect(await screen.findByRole('checkbox', { name: 'Collect feedback' })).toBeTruthy()
})
