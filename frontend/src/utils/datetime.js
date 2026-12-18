/**
 * Display formatter for UTC ISO-8601 timestamps. Uses Intl.DateTimeFormat with
 * an explicit Asia/Shanghai zone so results never depend on the host timezone
 * (spec §8.3: 2026-12-17T02:30:00.000Z -> 2026-12-17 10:30:00, labelled 北京时间).
 */

const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  hourCycle: 'h23',
  minute: '2-digit',
  second: '2-digit',
})

/**
 * @param {string|number|Date} iso a parseable UTC instant (ISO-8601 string with
 *   milliseconds per spec, epoch millis, or Date)
 * @returns {string} 'YYYY-MM-DD HH:mm:ss 北京时间'
 */
export function formatShanghai(iso) {
  const date = iso instanceof Date ? iso : new Date(iso)
  if (Number.isNaN(date.getTime())) {
    throw new TypeError('invalid date')
  }
  const p = Object.fromEntries(formatter.formatToParts(date).map(({ type, value }) => [type, value]))
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}:${p.second} 北京时间`
}
