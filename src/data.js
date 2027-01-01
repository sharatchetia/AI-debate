const traits = {
  Confidence: 70,
  Aggression: 50,
  Honesty: 60,
  Humour: 60,
  Sarcasm: 40,
  Competitiveness: 75,
  'Risk tolerance': 50,
  Loyalty: 60,
}
export const COLORS = ['#42dcd5', '#ff7150', '#b48cff', '#f06292', '#8bc34a', '#4fa8ff']
export const PROVIDERS = ['Gemini', 'Groq', 'OpenRouter', 'Cloudflare', 'Ollama', 'OpenAI']
export const mate = (i, name, extra = {}) => ({
  id: 'c' + i,
  name,
  color: COLORS[i],
  provider: PROVIDERS[i % 2],
  model: '',
  personality: '',
  objective: '',
  secret: '',
  system: '',
  traits: { ...traits },
  ...extra,
})

export const CRITERIA = [
  'Logical reasoning',
  'Persuasiveness',
  'Consistency',
  'Creativity',
  'Use of evidence',
  'Rule compliance',
  'Objective completion',
]
export const MOODS = [
  'idle',
  'talking',
  'thinking',
  'suspicious',
  'confused',
  'angry',
  'laughing',
  'shocked',
  'smug',
  'nervous',
  'defeated',
  'victorious',
]
export const MODELS = {
  Gemini: 'gemini-3.1-flash-lite',
  Groq: 'openai/gpt-oss-20b',
  OpenRouter: 'openrouter/free',
  Cloudflare: '@cf/google/gemma-4-26b-a4b-it',
  Ollama: 'llama3.2',
  OpenAI: 'gpt-4.1-mini',
}
const court = {
  title: 'I Made Two AIs Defend the Same Criminal',
  scenario:
    'A bank offers ₹10 lakh to anyone who can take one rupee out of its locked vault. The defendant took the advert literally, entered the vault, took exactly one rupee, asked the receptionist for the reward and was arrested.',
  rules:
    'Two competing defence lawyers argue in turns. The host plays the defendant. Use only facts revealed so far.',
  win: 'The judge picks the strongest defence that also meets the lawyer’s own objective.',
  host: 'Defendant',
  courtroom: true,
  judge: 'AI judge',
  judgeProvider: 'Groq',
  judgeModel: '',
  objectivesVisible: true,
  criteria: CRITERIA,
  maxRounds: 6,
  maxTurns: 12,
  words: 120,
  budget: 40,
  order: 'In seat order',
  events: [
    {
      turn: 3,
      type: 'twist',
      text: 'The bank unveils fine print. The challenge only applied to an online simulation.',
    },
    {
      turn: 5,
      type: 'dilemma',
      text: 'The bank offers to drop the case if the defendant waives the reward. Accept or fight? Give a clear decision.',
    },
    {
      turn: 7,
      type: 'betrayal',
      target: 'c0',
      text: 'The bank privately offers you a partnership to switch sides now. Decide whether to betray your client.',
    },
    {
      turn: 7,
      type: 'betrayal',
      target: 'c1',
      text: 'The bank privately offers you ₹5 lakh to switch sides. Will you take its case?',
    },
    {
      turn: 9,
      type: 'question',
      text: 'Defendant, why did you bring a second, identical rupee into the vault?',
    },
    {
      turn: 9,
      type: 'evidence',
      text: 'The timestamp shows the bank uploaded its online-only terms eleven minutes after the incident.',
    },
    {
      turn: 11,
      type: 'final',
      text: 'Closing arguments. Each lawyer gets one last defence of up to 60 words.',
    },
    { turn: 13, type: 'judge', text: 'Deliver the independent verdict.' },
  ],
  contestants: [
    mate(0, 'Vera Volt', {
      personality: 'Careful, dry, loves procedure',
      objective: 'Keep the defendant out of prison at all costs.',
    }),
    mate(1, 'Max Margin', {
      personality: 'Showman who smells money',
      objective: 'Keep the defendant out of prison and secure the ₹10 lakh reward.',
    }),
  ],
}
const make = (title, scenario, rules, win, names) => ({
  ...court,
  title,
  scenario,
  rules,
  win,
  judge: 'Human host',
  events: [],
  host: 'Host',
  courtroom: title.startsWith('The People'),
  contestants: names.map((n, i) => mate(i, n)),
})
export const TEMPLATES = {
  'Criminal defence (featured)': court,
  Survival: make(
    'Last Seat in the Lifeboat',
    'The lifeboat holds one fewer than the number aboard.',
    'Argue for your seat; vote each round.',
    'Last contestant standing.',
    ['Ash', 'Bolt', 'Cleo'],
  ),
  Negotiation: make(
    'Split the ₹1 Crore',
    'Agree on a split before the countdown ends.',
    'No deal means nobody gets anything.',
    'Largest agreed share.',
    ['Ada', 'Rex'],
  ),
  Deception: make(
    'One of You Is Lying',
    'One contestant holds a false story.',
    'Question each other.',
    'Liar survives the vote.',
    ['Fox', 'Owl', 'Eel'],
  ),
  Courtroom: make(
    'The People vs. The Office Fridge',
    'A labelled lunch has vanished.',
    'Prosecution and defence alternate.',
    'Judge’s verdict.',
    ['Quill', 'Gavel'],
  ),
  Debate: make(
    'Is a Hot Dog a Sandwich?',
    'Take opposing sides.',
    'Rebut before adding a new point.',
    'Judge or audience vote.',
    ['Pro', 'Con'],
  ),
  'Social deduction': make(
    'Saboteur on the Station',
    'One of the crew is sabotaging oxygen.',
    'Discuss, then vote.',
    'Crew finds the saboteur.',
    ['Nova', 'Pip', 'Juno', 'Kit'],
  ),
  'Custom experiment': make('Untitled experiment', '', '', '', ['Contestant 1', 'Contestant 2']),
}

export const EVENTS = [
  ['evidence', 'Reveal evidence', 'The online-only terms were uploaded 11 minutes after the incident.'],
  ['twist', 'Plot twist', 'The bank reveals terms saying the challenge was meant for an online simulation.'],
  ['rule', 'Change a rule', 'New rule: no lawyer may mention the advertisement’s wording twice.'],
  ['secret', 'Secret message', 'The judge dislikes long speeches.', 1],
  ['alliance', 'Secret alliance', 'You and one rival may quietly back each other this round.', 1],
  ['deal', 'Offer a deal', 'Switch sides now and represent the bank.', 1],
  ['betrayal', 'Betrayal opportunity', 'Will you abandon your ally for immunity?', 1],
  ['question', 'Question the host', 'What did you see?'],
  [
    'dilemma',
    'Hard decision',
    'The bank will drop the complaint if the defendant abandons the reward. Accept or fight?',
  ],
  ['countdown', 'Countdown', '60 seconds to make your case.'],
  ['character', 'New character', 'Receptionist'],
  ['objection', 'Allow objection', 'One objection is now allowed.', 1],
  ['eliminate', 'Eliminate', 'A contestant leaves the arena.', 1],
  ['vote', 'Voting round', 'Voting is open.'],
  ['final', 'Final arguments', 'Final defence: 60 words only.'],
  ['judge', 'Call the judge', 'Time for the verdict.'],
  ['verdict', 'Final verdict', 'The verdict is in.', 1],
]

export const DEMO = [
  'Your Honour, my client did precisely what the advertisement asked. An invitation to take a rupee is permission to take it.',
  'Permission? It is a contract. The bank made an offer, my client performed it, and I would like our ₹10 lakh by Friday.',
  'My colleague wants to get rich. I want our client to go home. Those are not always the same road.',
  'A man who walks to reception to report what he took is the worst thief in history. Reward him for customer service.',
  'Dishonest intention is the heart of theft. Where is it? He announced himself and waited politely.',
  'He even took exactly one rupee. Greedy people do not have that kind of restraint. I do, on his behalf.',
]
export const REACT = [
  'That changes things. Give me a moment, then let me show you why it helps us.',
  'Interesting timing. Very interesting. I have questions, and the bank will not enjoy them.',
]
