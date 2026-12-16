import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Limit, Snapshot, Totals } from '../types'

const PANE = 'verbrauch'
const EMPTY: Totals = { input: 0, cacheRead: 0, cacheWrite: 0, output: 0, requests: 0 }

const snapshot = atom({ plugin: 'token-anzeige', key: 'snapshot' } as const, null, { shape: 'snapshot-1' })
const totals = atom({ plugin: 'token-anzeige', key: 'totals' } as const, EMPTY, { shape: 'totals-1' })
const history = atom({ plugin: 'token-anzeige', key: 'history' } as const, [], { shape: 'history-1' })
const limits = atom({ plugin: 'token-anzeige', key: 'limits' } as const, [], { shape: 'limits-1' })
const turnStartUsd = atom({ plugin: 'token-anzeige', key: 'turnStartUsd' } as const, null)
const isHidden = atom({ plugin: 'token-anzeige', key: 'isHidden' } as const, false)
const model = atom({ plugin: 'token-anzeige', key: 'model' } as const, null)
const effort = atom({ plugin: 'token-anzeige', key: 'effort' } as const, null)
const branch = atom({ plugin: 'token-anzeige', key: 'branch' } as const, null)

// Farben
const ACCENT = '#a78bfa'
const MONEY = '#fbbf24'
const TRACK = '#3f3f46'
const BRANCH = '#2dd4bf'
const KIND = { cacheRead: '#60a5fa', cacheWrite: '#c084fc', input: '#34d399', output: '#f472b6' }

// Zahlen
const de = new Intl.NumberFormat('de-DE')
const num = (n: number) => de.format(Math.round(n))
const short = (n: number) =>
  n >= 1_000_000
    ? `${(n / 1_000_000).toFixed(1).replace('.', ',')} Mio.`
    : n >= 1000
      ? `${Math.round(n / 1000)}k`
      : String(Math.round(n))
const usd = (n: number) => `$${n.toFixed(2).replace('.', ',')}`

// Grün → Gelb → Rot, abhängig von der Stelle im Balken
function heat(t: number) {
  const stops = [
    [0x4a, 0xde, 0x80],
    [0xfa, 0xcc, 0x15],
    [0xf8, 0x71, 0x71],
  ] as const
  const x = Math.min(1, Math.max(0, t)) * 2
  const i = Math.min(1, Math.floor(x))
  const f = x - i
  const a = stops[i]!
  const b = stops[i + 1]!
  const c = a.map((v, k) => Math.round(v + (b[k]! - v) * f))
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('')
}

// Balken als Läufe gleicher Farbe (wenige Text-Elemente)
type Run = { text: string; color: string }
function gradientBar(percent: number, width: number): Run[] {
  const filled = Math.round((Math.min(100, Math.max(0, percent)) / 100) * width)
  const steps = 6
  const runs: Run[] = []
  for (let i = 0; i < width; i++) {
    const isOn = i < filled
    const color = isOn ? heat(Math.floor((i / Math.max(1, width - 1)) * steps) / steps) : TRACK
    const ch = isOn ? '━' : '─'
    const last = runs[runs.length - 1]
    if (last && last.color === color) last.text += ch
    else runs.push({ text: ch, color })
  }
  return runs
}

const SPARK = '▁▂▃▄▅▆▇█'
function sparkline(values: number[], width: number) {
  return values
    .slice(-width)
    .map(v => SPARK[Math.min(7, Math.floor((Math.min(100, v) / 100) * 8))])
    .join('')
}

// Nutzungslimits des Abos
const LIMIT_LABEL: Record<string, string> = { five_hour: '5 Std.', seven_day: 'Woche', spend_limit: 'Ausgaben' }
const LIMIT_TITLE: Record<string, string> = {
  five_hour: 'Aktuelles Limit (5 Std.)',
  seven_day: 'Wochenlimit',
  spend_limit: 'Ausgabenlimit',
}
const LIMIT_ORDER = ['five_hour', 'seven_day', 'spend_limit']
const pct = (n: number) => `${n.toFixed(Number.isInteger(n) ? 0 : 1).replace('.', ',')} %`

function sortLimits(list: Limit[]) {
  const rank = (k: string) => (LIMIT_ORDER.indexOf(k) + 1 || 99)
  return [...list].sort((a, b) => rank(a.kind) - rank(b.kind))
}

// „in 2 Std. 14 Min.“ bzw. „Fr. 14:00“ ab einem Tag Abstand
function resetText(iso: string | null, now: number) {
  if (!iso) return ''
  const at = Date.parse(iso)
  if (Number.isNaN(at)) return ''
  const mins = Math.max(0, Math.round((at - now) / 60_000))
  if (mins < 60) return `in ${mins} Min.`
  if (mins < 24 * 60) return `in ${Math.floor(mins / 60)} Std. ${mins % 60} Min.`
  const d = new Date(at)
  const day = ['So.', 'Mo.', 'Di.', 'Mi.', 'Do.', 'Fr.', 'Sa.'][d.getDay()]
  return `${day} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

// Modell: „claude-opus-5-5[1m]“ → „Opus 5.5 (1M)“, Unbekanntes bleibt wie es ist
function modelName(id: string) {
  const long = /\[1m\]/i.test(id) ? ' (1M)' : ''
  const bare = id.replace(/\[.*?\]/g, '').replace(/^claude-/, '').replace(/-\d{8}$/, '')
  const m = bare.match(/^([a-z]+)-(\d+)(?:-(\d+))?$/i)
  if (!m) return bare + long
  const family = m[1]!.charAt(0).toUpperCase() + m[1]!.slice(1)
  return `${family} ${m[2]}${m[3] ? '.' + m[3] : ''}${long}`
}

// Effort-Stufen von niedrig bis hoch
const EFFORT_COLOR: Record<string, string> = {
  low: '#94a3b8',
  medium: '#34d399',
  high: '#60a5fa',
  xhigh: '#c084fc',
  max: '#f472b6',
}
const EFFORT_LEVELS = ['low', 'medium', 'high', 'xhigh', 'max']
const effortText = (v: unknown): string | null =>
  typeof v === 'string' && v ? v : typeof v === 'number' ? String(v) : null

async function readModel($: EngineInterface) {
  try {
    const id = await $.session.model()
    if (id) await update($, model, () => id)
  } catch {
    // ohne Modellangabe zeigt die Zeile einfach keins
  }
}

// Git-Branch des Arbeitsverzeichnisses; ohne Branch (detached HEAD) die Revision, ohne Repo nichts
async function readBranch($: EngineInterface) {
  try {
    const copy = await $.vcs.detect({ path: '.' })
    const name = copy ? (copy.branch ?? (copy.revision ? copy.revision.slice(0, 7) : null)) : null
    await update($, branch, () => name)
  } catch {
    await update($, branch, () => null)
  }
}

const clip = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1) + '…' : s)

async function readUsage($: EngineInterface): Promise<Snapshot> {
  const u = await $.session.usage()
  const tokens = u.context.tokens ?? 0
  const next: Limit[] = sortLimits(
    u.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt ?? null })),
  )
  await update($, limits, () => next)
  return {
    contextTokens: tokens,
    window: u.context.window,
    percent: u.context.percent ?? (u.context.window ? Math.round((tokens / u.context.window) * 100) : 0),
    usd: u.cost ? u.cost.usd : null,
    hasUnknownPrice: u.cost?.hasUnknownPrice === true,
  }
}

async function refresh($: EngineInterface, withBranch = false) {
  await readModel($)
  if (withBranch) await readBranch($)
  const s = await readUsage($)
  await update($, snapshot, () => s)
  return s
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'verbrauch',
      description: 'Panel mit Kontextfenster, Tokens und Kosten öffnen (/verbrauch aus | an blendet die Zeile aus/ein)',
    })
    const s = await refresh($, true)
    await update($, turnStartUsd, v => v ?? s.usd)
    // Vor der ersten Anfrage: die eingestellte Stufe aus den Settings
    try {
      const level = effortText(await $.settings.read({ key: 'effortLevel' }))
      if (level) await update($, effort, v => v ?? level)
    } catch {
      // keine Einstellung – die erste Anfrage liefert die Stufe
    }
    return next(e)
  })

  on('prompt.submit', async ($, e, next) => {
    try {
      const s = await refresh($, true)
      await update($, turnStartUsd, () => s.usd)
    } catch {
      // Die Anzeige darf das Abschicken nie aufhalten.
    }
    return next(e)
  }).catch(($, e, next) => next(e))

  on('turn.step', async function* ($, e, next) {
    // Stufe und Modell, mit denen der Hauptloop gerade wirklich anfragt
    if (!e.agentId) {
      const level = effortText(e.effort)
      await update($, effort, () => level)
      if (e.model) await update($, model, v => v ?? e.model)
    }
    const result = yield* next(e)
    const u = result.usage
    if (u) {
      await update($, totals, t => ({
        input: t.input + u.input_tokens,
        cacheRead: t.cacheRead + u.cache_read_input_tokens,
        cacheWrite: t.cacheWrite + u.cache_creation_input_tokens,
        output: t.output + u.output_tokens,
        requests: t.requests + 1,
      }))
    }
    const s = await refresh($)
    if (!e.agentId) await update($, history, list => [...list, s.percent].slice(-120))
    return result
  })

  on('session.measure', async ($, e, next) => {
    if (e.changed.includes('rateLimits')) {
      await update($, limits, () =>
        sortLimits(e.rateLimits.map(l => ({ kind: l.kind, percentUsed: l.percentUsed, resetsAt: l.resetsAt ?? null }))),
      )
    }
    return next(e)
  })

  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    await refresh($, true)
    return result
  })

  on('command.run', { command: 'verbrauch' }, async ($, e) => {
    const arg = e.args.trim().toLowerCase()
    if (arg === 'aus') {
      await update($, isHidden, () => true)
      return { text: 'Verbrauchszeile ausgeblendet. „/verbrauch an“ blendet sie wieder ein.' }
    }
    if (arg === 'an') {
      await update($, isHidden, () => false)
      return { text: 'Verbrauchszeile eingeblendet.' }
    }
    await refresh($)
    await $.ui.open({ id: PANE, title: 'Verbrauch' })
    return { text: 'Verbrauchs-Panel geöffnet.' }
  })

  // ── Zeile über dem Prompt ──────────────────────────────────────────
  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isHidden))) return next(e)
    const s = await read($, snapshot)
    if (!s) return next(e)
    const t = await read($, totals)
    const start = await read($, turnStartUsd)
    const lim = await read($, limits)
    const mod = await read($, model)
    const eff = await read($, effort)
    const br = await read($, branch)
    const { Box, Text } = $.ui.resolve(e)

    const cols = e.props.bodyColumns
    const showBranch = br !== null && cols >= 44
    const showModel = mod !== null && cols >= 60
    const showTokens = cols >= 84
    const showBar = cols >= 52
    const showLimits = lim.length > 0 && cols >= 70
    const delta = s.usd !== null && start !== null ? s.usd - start : 0
    const sep = <Text color={TRACK}> │ </Text>

    return (
      <Box>
        <Text color={ACCENT}>◆ </Text>
        {showBranch && <Text color={BRANCH}>⎇ </Text>}
        {showBranch && (
          <Text color={BRANCH} bold>
            {clip(br, cols >= 100 ? 32 : 20)}
          </Text>
        )}
        {showBranch && sep}
        {showModel && (
          <Text color={ACCENT} bold>
            {modelName(mod)}
          </Text>
        )}
        {showModel && eff && <Text color={EFFORT_COLOR[eff] ?? ACCENT}> · {eff}</Text>}
        {showModel && sep}
        <Text dimColor>Kontext </Text>
        {showBar &&
          gradientBar(s.percent, 14).map(r => <Text color={r.color}>{r.text}</Text>)}
        <Text color={heat(s.percent / 100)} bold>
          {' '}
          {s.percent} %
        </Text>
        <Text dimColor>
          {' '}
          {short(s.contextTokens)}/{short(s.window)}
        </Text>
        {showTokens && sep}
        {showTokens && <Text color={KIND.cacheRead}>⇡ </Text>}
        {showTokens && <Text>{short(t.input + t.cacheRead + t.cacheWrite)}</Text>}
        {showTokens && <Text color={KIND.output}> ⇣ </Text>}
        {showTokens && <Text>{short(t.output)}</Text>}
        {s.usd !== null && sep}
        {s.usd !== null && (
          <Text color={MONEY} bold>
            ≈ {usd(s.usd)}
          </Text>
        )}
        {s.usd !== null && delta >= 0.005 && <Text dimColor> +{usd(delta)}</Text>}
        {showLimits && sep}
        {showLimits &&
          lim.map((l, i) => (
            <Text>
              {i > 0 && <Text color={TRACK}> · </Text>}
              <Text dimColor>{LIMIT_LABEL[l.kind] ?? l.kind} </Text>
              <Text color={heat(l.percentUsed / 100)} bold>
                {pct(l.percentUsed)}
              </Text>
            </Text>
          ))}
      </Box>
    )
  })

  // ── Panel ──────────────────────────────────────────────────────────
  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const { Box, Text } = $.ui.resolve(e)
    const s = await read($, snapshot)
    const t = await read($, totals)
    const hist = await read($, history)
    const start = await read($, turnStartUsd)
    const lim = await read($, limits)
    const mod = await read($, model)
    const eff = await read($, effort)
    const now = await $.clock.now()
    const width = Math.max(20, Math.min(60, e.props.bodyColumns - 4))

    if (!s) return <Text dimColor>Noch keine Daten – nach der nächsten Anfrage geht es los.</Text>

    const heading = (label: string, right?: string) => (
      <Box justifyContent="space-between" width={width}>
        <Text color={ACCENT} bold>
          {label}
        </Text>
        {right ? <Text dimColor>{right}</Text> : <Text> </Text>}
      </Box>
    )

    const rows = [
      { label: 'Cache gelesen', value: t.cacheRead, color: KIND.cacheRead },
      { label: 'Cache geschrieben', value: t.cacheWrite, color: KIND.cacheWrite },
      { label: 'Eingabe', value: t.input, color: KIND.input },
      { label: 'Ausgabe', value: t.output, color: KIND.output },
    ]
    const sum = rows.reduce((n, r) => n + r.value, 0)
    const max = Math.max(1, ...rows.map(r => r.value))
    const labelW = 18
    const numW = 11
    const barW = Math.max(4, width - labelW - numW - 2)
    const delta = s.usd !== null && start !== null ? s.usd - start : null

    return (
      <Box flexDirection="column" paddingX={1}>
        {heading('MODELL', mod ?? undefined)}
        <Text>
          <Text bold>{mod ? modelName(mod) : 'unbekannt'}</Text>
          <Text dimColor>   Effort </Text>
          {eff ? (
            EFFORT_LEVELS.map((l, i) => (
              <Text color={l === eff ? EFFORT_COLOR[l] : TRACK} bold={l === eff}>
                {i > 0 ? ' ' : ''}
                {l}
              </Text>
            ))
          ) : (
            <Text dimColor>keine</Text>
          )}
        </Text>
        <Text> </Text>

        {heading('KONTEXTFENSTER')}
        <Box>
          {gradientBar(s.percent, width - 6).map(r => (
            <Text color={r.color}>{r.text}</Text>
          ))}
          <Text color={heat(s.percent / 100)} bold>
            {' '}
            {String(s.percent).padStart(3)} %
          </Text>
        </Box>
        <Text>
          <Text bold>{num(s.contextTokens)}</Text>
          <Text dimColor> von {num(s.window)} Tokens · </Text>
          <Text color={heat(0)}>{num(Math.max(0, s.window - s.contextTokens))} frei</Text>
        </Text>
        {hist.length > 1 && (
          <Text>
            <Text dimColor>Verlauf </Text>
            <Text color={ACCENT}>{sparkline(hist, width - 8)}</Text>
          </Text>
        )}
        <Text> </Text>

        {heading('NUTZUNGSLIMITS', 'Abo')}
        {lim.length === 0 ? (
          <Text dimColor>Keine Limitdaten – nur mit Abo und nach der ersten Antwort.</Text>
        ) : (
          lim.map(l => (
            <Box flexDirection="column">
              <Box width={width} justifyContent="space-between">
                <Text>{LIMIT_TITLE[l.kind] ?? l.kind}</Text>
                <Text dimColor>{l.resetsAt ? `Reset ${resetText(l.resetsAt, now)}` : ' '}</Text>
              </Box>
              <Box>
                {gradientBar(l.percentUsed, width - 8).map(r => (
                  <Text color={r.color}>{r.text}</Text>
                ))}
                <Text color={heat(l.percentUsed / 100)} bold>
                  {' '}
                  {pct(l.percentUsed).padStart(7)}
                </Text>
              </Box>
            </Box>
          ))
        )}
        <Text> </Text>

        {heading('TOKENS DIESER SITZUNG', `${t.requests} Anfragen`)}
        {rows.map(r => {
          const len = r.value > 0 ? Math.max(1, Math.round((r.value / max) * barW)) : 0
          return (
            <Box>
              <Box width={labelW}>
                <Text dimColor>{r.label}</Text>
              </Box>
              <Text color={r.color}>{'█'.repeat(len)}</Text>
              <Text color={TRACK}>{'·'.repeat(barW - len)}</Text>
              <Box width={numW + 2} justifyContent="flex-end">
                <Text>{num(r.value)}</Text>
              </Box>
            </Box>
          )
        })}
        <Box width={width} justifyContent="space-between">
          <Text bold>Gesamt</Text>
          <Text bold>{num(sum)}</Text>
        </Box>
        <Text> </Text>

        {heading('KOSTEN', 'Schätzung')}
        {s.usd === null ? (
          <Text dimColor>Keine Kostenangabe verfügbar.</Text>
        ) : (
          <Box>
            <Text color={MONEY} bold>
              {usd(s.usd)}
            </Text>
            {delta !== null && <Text dimColor>   letzter Turn +{usd(Math.max(0, delta))}</Text>}
          </Box>
        )}
        <Text dimColor>
          {s.hasUnknownPrice ? 'Enthält ein Modell ohne bekannten Preis. ' : ''}Listenpreise, keine Rechnung.
        </Text>
      </Box>
    )
  })
}
