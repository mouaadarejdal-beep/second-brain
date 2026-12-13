// Date helpers. All keys are local-timezone `YYYY-MM-DD` strings — never derived
// via toISOString(), which would shift days across timezones.

const pad = (n: number) => String(n).padStart(2, '0')

/** Local date -> 'YYYY-MM-DD'. */
export function dateKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 'YYYY-MM-DD' -> local midnight Date. */
export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

export function todayKey(): string {
  return dateKey(new Date())
}

/** Add n days (n may be negative) to a key. */
export function addDays(key: string, n: number): string {
  const d = parseKey(key)
  d.setDate(d.getDate() + n)
  return dateKey(d)
}

export function monthOf(key: string): { year: number; month: number } {
  const d = parseKey(key)
  return { year: d.getFullYear(), month: d.getMonth() }
}

export function monthLabel(year: number, month: number): string {
  return new Date(year, month, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' })
}

export function weekdayLabels(): string[] {
  return ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']
}

/**
 * Weeks of a month as rows of 7 cells (Monday-first). Cells outside the month
 * are null.
 */
export function monthMatrix(year: number, month: number): (string | null)[][] {
  const first = new Date(year, month, 1)
  const lead = (first.getDay() + 6) % 7 // Monday = 0
  const count = new Date(year, month + 1, 0).getDate()
  const cells: (string | null)[] = Array(lead).fill(null)
  for (let day = 1; day <= count; day++) cells.push(`${year}-${pad(month + 1)}-${pad(day)}`)
  while (cells.length % 7 !== 0) cells.push(null)
  const rows: (string | null)[][] = []
  for (let i = 0; i < cells.length; i += 7) rows.push(cells.slice(i, i + 7))
  return rows
}

/** 'Wed, Jul 16' style label. */
export function humanDate(key: string): string {
  return parseKey(key).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })
}

/** Night reflection window opens at 8pm local time. */
export function isEvening(d: Date): boolean {
  return d.getHours() >= 20
}

export function validDay(value: string | null | undefined): value is string {
  return !!value && /^[1-9]\d{3}-\d{2}-\d{2}$/.test(value) && dateKey(parseKey(value)) === value
}

export function weekStart(day: string): string {
  return addDays(day, -((parseKey(day).getDay() + 6) % 7))
}

export function deviceZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone
}

// A report may convert thousands of legacy timestamps in the same zone.
let dayFormatter: { zone: string; format: Intl.DateTimeFormat } | undefined

export function dayInZone(instant: string | Date, zone: string): string {
  if (dayFormatter?.zone !== zone) {
    dayFormatter = { zone, format: new Intl.DateTimeFormat('en', {
      timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit',
    }) }
  }
  const parts = dayFormatter.format.formatToParts(new Date(instant))
  const get = (type: string) => parts.find((part) => part.type === type)?.value
  return `${get('year')}-${get('month')}-${get('day')}`
}

export function localInput(instant: string): string {
  const value = new Date(instant)
  return `${dateKey(value)}T${pad(value.getHours())}:${pad(value.getMinutes())}`
}

export function localInstant(input: string, occurrence: 'first' | 'second' | 'reject' = 'reject'): string {
  const value = new Date(input)
  if (!Number.isFinite(value.valueOf()) || localInput(value.toISOString()) !== input) {
    throw new Error('Choose a valid local date and time.')
  }
  const later = new Date(value.valueOf() + 3 * 60 * 60_000)
  const change = later.getTimezoneOffset() - value.getTimezoneOffset()
  if (change > 0) {
    const repeated = new Date(value.valueOf() + change * 60_000)
    if (localInput(repeated.toISOString()) === input) {
      if (occurrence === 'reject') throw new Error('This time occurs twice after a clock change. Choose an unambiguous time.')
      if (occurrence === 'second') return repeated.toISOString()
    }
  }
  return value.toISOString()
}
