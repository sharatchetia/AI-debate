import { z } from 'zod'
import { CRITERIA, EVENTS, MOODS, PROVIDERS, mate } from '../src/data.js'
export class Fault extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
export function check(condition, message, status) {
  if (!condition) throw new Fault(message, status)
}
export const str = (n = 2000) => z.string().trim().min(1).max(n)
export const num = (min, max) => z.number().int().min(min).max(max)
export const seat = z.string().regex(/^c[0-9]{1,24}$/)
const title = str(100)
const model = z
  .string()
  .trim()
  .max(140)
  .regex(/^(?!.*\.\.)[a-zA-Z0-9_@:/.-]*$/)
export const connection = z.object({ provider: z.enum(PROVIDERS), model })
const traits = z.object(Object.fromEntries(Object.keys(mate(0, '').traits).map((k) => [k, num(0, 100)])))
const contestant = connection.extend({
  id: seat,
  name: str(26),
  color: z.string().regex(/^#[a-fA-F0-9]{6}$/),
  traits,
  personality: z.string().max(1000),
  objective: z.string().max(1000),
  secret: z.string().max(2000),
  system: z.string().max(2000).default(''),
})
const types = EVENTS.map((e) => e[0])
export const cue = z
  .object({
    type: z.enum(types),
    text: str(),
    target: seat.optional(),
    other: seat.optional(),
    turn: num(1, 301).optional(),
    seconds: num(1, 3600).optional(),
    hidden: z.boolean().optional(),
  })
  .superRefine((e, ctx) => {
    if (
      (EVENTS.find((x) => x[0] === e.type)[3] && !e.target) ||
      (e.type === 'alliance' && (!e.other || e.target === e.other)) ||
      (e.type === 'character' && e.text.length > 26)
    )
      ctx.addIssue({ code: 'custom', message: 'Check participants or character name.' })
  })
export const config = z
  .object({
    title,
    scenario: str(5000),
    rules: str(3000),
    win: str(),
    host: str(26).default('Host'),
    courtroom: z.boolean().default(false),
    judge: z.enum(['AI judge', 'Human host']),
    judgeProvider: z.enum(PROVIDERS).default('Groq'),
    judgeModel: model.default(''),
    objectivesVisible: z.boolean().default(false),
    criteria: z.array(z.enum(CRITERIA)).min(1).max(7).default(CRITERIA),
    order: z.enum(['In seat order', 'Reverse order', 'Random']),
    maxTurns: num(1, 300),
    maxRounds: num(1, 150).default(30),
    words: num(10, 500),
    budget: num(1, 500).default(40),
    contestants: z.array(contestant).min(2).max(6),
    events: z.array(cue).max(200).default([]),
  })
  .refine(
    (c) =>
      new Set(c.contestants.map((x) => x.id)).size === c.contestants.length &&
      new Set(c.contestants.map((x) => x.name.toLowerCase())).size === c.contestants.length &&
      c.events.every(
        (e) => e.turn && [e.target, e.other].every((id) => !id || c.contestants.some((x) => x.id === id)),
      ),
  )
export const create = z.object({ cfg: config, mode: z.enum(['demo', 'live']) })
export const management = z.discriminatedUnion('kind', [
  z.object({ kind: z.literal('rename'), title }),
  z.object({ kind: z.literal('duplicate') }),
  z.object({ kind: z.literal('branch'), index: num(0, 9999) }),
  z.object({ kind: z.literal('publish'), value: z.boolean() }),
  z.object({ kind: z.literal('delete'), confirm: z.literal(true) }),
  z.object({
    kind: z.literal('tag'),
    index: num(0, 9999),
    tag: z.enum(['Bookmark', 'Highlight', 'Funny', 'Dramatic']),
  }),
  z.object({ kind: z.literal('clip'), from: num(0, 9999), to: num(0, 9999), title }),
  z.object({ kind: z.literal('unclip'), index: num(0, 9999) }),
])
export const action = z.discriminatedUnion('kind', [
  z.object({
    kind: z.enum(['step', 'reveal', 'stop', 'interrupt', 'skip', 'pause', 'replay', 'return', 'judge']),
  }),
  z.object({ kind: z.literal('host'), text: str(4000), as: str(26) }),
  z.object({ kind: z.literal('score'), target: seat, delta: z.union([z.literal(-1), z.literal(1)]) }),
  z.object({ kind: z.literal('mood'), target: seat, mood: z.enum([...MOODS, 'auto']) }),
  z.object({ kind: z.literal('cue'), cue, index: num(0, 199).optional() }),
  z.object({ kind: z.enum(['trigger', 'cancel', 'up', 'down']), index: num(0, 199) }),
])
export function parse(schema, data) {
  const result = schema.safeParse(data)
  if (!result.success)
    throw new Fault(
      'Invalid ' +
        (result.error.issues[0]?.path.join(' · ') || 'input') +
        '. Check required fields, limits and contestant names.',
    )
  return result.data
}
