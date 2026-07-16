import { describe, expect, it } from 'vitest'
import {
  bestStreak,
  completionFor,
  currentStreak,
  dayMarkers,
  ideaToTask,
  inboxIdeas,
} from '../data/logic'
import type { Idea, Tag, Task } from '../data/types'
import { addDays, isEvening, monthMatrix, parseKey } from '../lib/dates'

function task(over: Partial<Task>): Task {
  return {
    id: over.id ?? Math.random().toString(36),
    title: 'x',
    notes: null,
    scheduled_date: '2026-07-16',
    done: false,
    done_at: null,
    tag_id: null,
    created_at: '2026-07-16T10:00:00Z',
    ...over,
  }
}

function idea(over: Partial<Idea>): Idea {
  return {
    id: over.id ?? Math.random().toString(36),
    content: 'an idea',
    captured_date: '2026-07-16',
    tag_id: null,
    converted_task_id: null,
    created_at: '2026-07-16T10:00:00Z',
    ...over,
  }
}

describe('dates', () => {
  it('addDays crosses month boundaries in local time', () => {
    expect(addDays('2026-07-31', 1)).toBe('2026-08-01')
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31')
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28')
  })

  it('monthMatrix lays out July 2026 Monday-first', () => {
    const rows = monthMatrix(2026, 6)
    expect(rows).toHaveLength(5)
    // July 1st 2026 is a Wednesday -> two leading blanks
    expect(rows[0][0]).toBeNull()
    expect(rows[0][1]).toBeNull()
    expect(rows[0][2]).toBe('2026-07-01')
    expect(rows[4][4]).toBe('2026-07-31')
    expect(rows.flat()).toHaveLength(35)
  })

  it('parseKey gives local midnight', () => {
    const d = parseKey('2026-07-16')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(6)
    expect(d.getDate()).toBe(16)
  })

  it('isEvening opens at 8pm', () => {
    expect(isEvening(new Date(2026, 6, 16, 19, 59))).toBe(false)
    expect(isEvening(new Date(2026, 6, 16, 20, 0))).toBe(true)
  })
})

describe('completionFor', () => {
  it('is null (no data) for a day without tasks — never 100%', () => {
    expect(completionFor([], '2026-07-16').pct).toBeNull()
  })

  it('rounds done/total', () => {
    const tasks = [task({ done: true }), task({ done: true }), task({})]
    expect(completionFor(tasks, '2026-07-16')).toEqual({ total: 3, done: 2, pct: 67 })
  })

  it('ignores other days', () => {
    const tasks = [task({ scheduled_date: '2026-07-15', done: true })]
    expect(completionFor(tasks, '2026-07-16').total).toBe(0)
  })
})

describe('currentStreak', () => {
  it('counts consecutive reflected days ending today', () => {
    const set = new Set(['2026-07-14', '2026-07-15', '2026-07-16'])
    expect(currentStreak(set, '2026-07-16')).toBe(3)
  })

  it('grants grace when today is not logged yet', () => {
    const set = new Set(['2026-07-14', '2026-07-15'])
    expect(currentStreak(set, '2026-07-16')).toBe(2)
  })

  it('breaks on a missed day', () => {
    const set = new Set(['2026-07-13', '2026-07-14'])
    expect(currentStreak(set, '2026-07-16')).toBe(0)
  })

  it('is 0 for an empty history', () => {
    expect(currentStreak(new Set(), '2026-07-16')).toBe(0)
  })
})

describe('bestStreak', () => {
  it('finds the longest run', () => {
    const set = new Set(['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-10', '2026-07-11'])
    expect(bestStreak(set)).toBe(3)
  })

  it('is 0 with no reflections', () => {
    expect(bestStreak(new Set())).toBe(0)
  })
})

describe('ideaToTask', () => {
  it('carries content, tag and date into the task', () => {
    const i = idea({ content: 'Build the calendar', tag_id: 'tag-1' })
    const t = ideaToTask(i, '2026-08-01', '2026-07-16T21:00:00Z', 'task-9')
    expect(t).toMatchObject({
      id: 'task-9',
      title: 'Build the calendar',
      tag_id: 'tag-1',
      scheduled_date: '2026-08-01',
      done: false,
    })
  })
})

describe('inboxIdeas', () => {
  it('hides converted ideas and sorts newest first', () => {
    const a = idea({ id: 'a', created_at: '2026-07-15T08:00:00Z' })
    const b = idea({ id: 'b', created_at: '2026-07-16T08:00:00Z' })
    const c = idea({ id: 'c', converted_task_id: 'task-1' })
    expect(inboxIdeas([a, b, c]).map((i) => i.id)).toEqual(['b', 'a'])
  })
})

describe('dayMarkers', () => {
  const tags: Tag[] = [
    { id: 't1', name: 'Work', color: '#111111', created_at: '' },
    { id: 't2', name: 'Health', color: '#222222', created_at: '' },
    { id: 't3', name: 'Fun', color: '#333333', created_at: '' },
    { id: 't4', name: 'Extra', color: '#444444', created_at: '' },
  ]

  it('collects distinct tag colors from the day, capped at 3', () => {
    const tasks = [
      task({ tag_id: 't1' }),
      task({ tag_id: 't1' }),
      task({ tag_id: 't2' }),
      task({ tag_id: 't3' }),
      task({ tag_id: 't4' }),
    ]
    const m = dayMarkers(tasks, [], '2026-07-16', tags)
    expect(m.colors).toEqual(['#111111', '#222222', '#333333'])
    expect(m.extra).toBe(1)
    expect(m.count).toBe(5)
  })

  it('flags untagged items and counts ideas too', () => {
    const m = dayMarkers([task({})], [idea({})], '2026-07-16', tags)
    expect(m.colors).toEqual([])
    expect(m.untagged).toBe(true)
    expect(m.count).toBe(2)
  })
})
