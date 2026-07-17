import { describe, expect, it } from 'vitest'
import {
  allIdeas,
  bestStreak,
  completionFor,
  currentStreak,
  dayItemMarkers,
  ideaToTask,
  projectProgress,
  routinesDue,
  todayIdeas,
} from '../data/logic'
import type { Idea, ProjectStep, Routine, Tag, Task } from '../data/types'
import { addDays, isEvening, monthMatrix, parseKey } from '../lib/dates'

function task(over: Partial<Task>): Task {
  return {
    id: over.id ?? Math.random().toString(36),
    title: 'x',
    notes: null,
    scheduled_date: '2026-07-17',
    done: false,
    done_at: null,
    tag_id: null,
    routine_id: null,
    created_at: '2026-07-17T10:00:00Z',
    ...over,
  }
}

function idea(over: Partial<Idea>): Idea {
  return {
    id: over.id ?? Math.random().toString(36),
    content: 'an idea',
    captured_date: '2026-07-17',
    scheduled_date: null,
    tag_id: null,
    converted_task_id: null,
    archived_at: null,
    created_at: '2026-07-17T10:00:00Z',
    ...over,
  }
}

function routine(over: Partial<Routine>): Routine {
  return {
    id: over.id ?? Math.random().toString(36),
    title: 'stretch',
    tag_id: null,
    active: true,
    created_at: '2026-07-01T08:00:00Z',
    ...over,
  }
}

function step(over: Partial<ProjectStep>): ProjectStep {
  return {
    id: over.id ?? Math.random().toString(36),
    project_id: 'p1',
    title: 'step',
    done: false,
    position: 1,
    created_at: '2026-07-17T10:00:00Z',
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
    const d = parseKey('2026-07-17')
    expect(d.getFullYear()).toBe(2026)
    expect(d.getMonth()).toBe(6)
    expect(d.getDate()).toBe(17)
  })

  it('isEvening opens at 8pm', () => {
    expect(isEvening(new Date(2026, 6, 17, 19, 59))).toBe(false)
    expect(isEvening(new Date(2026, 6, 17, 20, 0))).toBe(true)
  })
})

describe('completionFor', () => {
  it('is null (no data) for a day without tasks — never 100%', () => {
    expect(completionFor([], '2026-07-17').pct).toBeNull()
  })

  it('rounds done/total', () => {
    const tasks = [task({ done: true }), task({ done: true }), task({})]
    expect(completionFor(tasks, '2026-07-17')).toEqual({ total: 3, done: 2, pct: 67 })
  })
})

describe('streaks', () => {
  it('counts consecutive reflected days ending today', () => {
    const set = new Set(['2026-07-15', '2026-07-16', '2026-07-17'])
    expect(currentStreak(set, '2026-07-17')).toBe(3)
  })

  it('grants grace when today is not logged yet', () => {
    const set = new Set(['2026-07-15', '2026-07-16'])
    expect(currentStreak(set, '2026-07-17')).toBe(2)
  })

  it('breaks on a missed day', () => {
    const set = new Set(['2026-07-14', '2026-07-15'])
    expect(currentStreak(set, '2026-07-17')).toBe(0)
  })

  it('bestStreak finds the longest run', () => {
    const set = new Set(['2026-07-01', '2026-07-02', '2026-07-03', '2026-07-10', '2026-07-11'])
    expect(bestStreak(set)).toBe(3)
  })
})

describe('ideas: Active (today) vs Archive (everything ever)', () => {
  it('Active shows only today’s unarchived captures — converted ones included', () => {
    const todays = idea({ id: 'a', captured_date: '2026-07-17', converted_task_id: 'task-1' })
    const older = idea({ id: 'b', captured_date: '2026-07-10' })
    const archivedToday = idea({ id: 'c', captured_date: '2026-07-17', archived_at: '2026-07-17T21:00:00Z' })
    expect(todayIdeas([todays, older, archivedToday], '2026-07-17').map((i) => i.id)).toEqual(['a'])
  })

  it('Archive holds every idea ever written, newest first', () => {
    const first = idea({ id: 'a', captured_date: '2026-07-01', created_at: '2026-07-01T08:00:00Z' })
    const archived = idea({ id: 'b', created_at: '2026-07-10T08:00:00Z', archived_at: '2026-07-11T08:00:00Z' })
    const todays = idea({ id: 'c', created_at: '2026-07-17T08:00:00Z' })
    expect(allIdeas([first, archived, todays]).map((i) => i.id)).toEqual(['c', 'b', 'a'])
  })
})

describe('ideaToTask', () => {
  it('carries content, tag and date into the task copy', () => {
    const i = idea({ content: 'Build the calendar', tag_id: 'tag-1' })
    const t = ideaToTask(i, '2026-08-01', '2026-07-17T21:00:00Z', 'task-9')
    expect(t).toMatchObject({
      id: 'task-9',
      title: 'Build the calendar',
      tag_id: 'tag-1',
      scheduled_date: '2026-08-01',
      done: false,
      routine_id: null,
    })
  })
})

describe('dayItemMarkers', () => {
  const tags: Tag[] = [
    { id: 't1', name: 'Work', color: '#111111', created_at: '' },
    { id: 't2', name: 'Health', color: '#222222', created_at: '' },
  ]

  it('keeps task and idea markers apart', () => {
    const tasks = [task({ tag_id: 't1' })]
    const ideas = [idea({ tag_id: 't2', scheduled_date: '2026-07-17', captured_date: '2026-07-01' })]
    const m = dayItemMarkers(tasks, ideas, '2026-07-17', tags)
    expect(m.tasks.colors).toEqual(['#111111'])
    expect(m.ideas.colors).toEqual(['#222222'])
  })

  it('shows a scheduled idea on its planned day and its captured day', () => {
    const i = idea({ scheduled_date: '2026-08-01', captured_date: '2026-07-17' })
    expect(dayItemMarkers([], [i], '2026-08-01', tags).ideas.count).toBe(1)
    expect(dayItemMarkers([], [i], '2026-07-17', tags).ideas.count).toBe(1)
    expect(dayItemMarkers([], [i], '2026-07-20', tags).ideas.count).toBe(0)
  })

  it('hides archived ideas from the calendar', () => {
    const i = idea({ scheduled_date: '2026-08-01', archived_at: '2026-07-17T21:00:00Z' })
    expect(dayItemMarkers([], [i], '2026-08-01', tags).ideas.count).toBe(0)
  })
})

describe('routinesDue', () => {
  it('lists active routines without a task instance today', () => {
    const r1 = routine({ id: 'r1' })
    const r2 = routine({ id: 'r2' })
    const paused = routine({ id: 'r3', active: false })
    const tasks = [task({ routine_id: 'r1', scheduled_date: '2026-07-17' })]
    expect(routinesDue([r1, r2, paused], tasks, '2026-07-17').map((r) => r.id)).toEqual(['r2'])
  })

  it('materializes fresh every day', () => {
    const r1 = routine({ id: 'r1' })
    const yesterdayInstance = task({ routine_id: 'r1', scheduled_date: '2026-07-16' })
    expect(routinesDue([r1], [yesterdayInstance], '2026-07-17').map((r) => r.id)).toEqual(['r1'])
  })
})

describe('projectProgress', () => {
  it('is null with no steps and counts done steps otherwise', () => {
    expect(projectProgress([], 'p1').pct).toBeNull()
    const steps = [step({ done: true }), step({}), step({ project_id: 'other', done: true })]
    expect(projectProgress(steps, 'p1')).toEqual({ total: 2, done: 1, pct: 50 })
  })
})
