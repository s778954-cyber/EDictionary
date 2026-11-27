// 假資料（階段 0 專用）。階段 2 會換成真的字典與本機資料庫。
// 單字與片語放在同一份清單，用 type 區分；一個條目可以屬於多本單字本（bookIds）。
import type { Messages } from '../i18n/zh'

export type BookIcon = 'work' | 'home' | 'cart' | 'food'
export type Book = {
  id: string
  kind: 'scenario' | 'inbox'
  name: { zh: string; en: string }
  icon?: BookIcon
}

export type Example = { text: string; hl?: string; bookId?: string }
export type Entry = {
  id: string
  text: string
  type: 'word' | 'phrase'
  pos?: string // 詞性縮寫，例如 adj.
  phraseKind?: 'phraseVerb' | 'phraseOther'
  zh: string
  en: string
  syllables?: string[]
  forms?: { k: keyof Messages; v: string }[]
  examples?: Example[]
  syn?: string[]
  ant?: string[]
  similar?: string[]
  mine?: string
  bookIds: string[]
}

export const books: Book[] = [
  { id: 'work', kind: 'scenario', name: { zh: '工作', en: 'Work' }, icon: 'work' },
  { id: 'daily', kind: 'scenario', name: { zh: '日常生活', en: 'Daily life' }, icon: 'home' },
  { id: 'market', kind: 'scenario', name: { zh: '超市', en: 'Supermarket' }, icon: 'cart' },
  { id: 'food', kind: 'scenario', name: { zh: '餐廳', en: 'Restaurant' }, icon: 'food' },
  { id: 'inbox', kind: 'inbox', name: { zh: '2026-11 英文課（匯入）', en: '2026-11 English class (imported)' } },
]

const w = (id: string, rest: Omit<Entry, 'id' | 'type' | 'text'> & { text?: string }): Entry => ({
  id,
  text: rest.text ?? id,
  type: 'word',
  ...rest,
})
const p = (id: string, text: string, rest: Omit<Entry, 'id' | 'type' | 'text'>): Entry => ({
  id,
  text,
  type: 'phrase',
  phraseKind: 'phraseVerb',
  ...rest,
})

export const entries: Entry[] = [
  // ── 單字 ──
  w('confident', {
    pos: 'adj.',
    zh: '自信的；有信心的；確信的',
    en: 'feeling sure about yourself and your abilities',
    syllables: ['con', 'fi', 'dent'],
    forms: [
      { k: 'formComp', v: 'more confident' },
      { k: 'formSup', v: 'most confident' },
      { k: 'formNoun', v: 'confidence' },
      { k: 'formAdv', v: 'confidently' },
    ],
    examples: [{ text: 'She felt confident about the interview.', hl: 'confident' }],
    syn: ['sure', 'certain', 'self-assured'],
    ant: ['unsure', 'shy', 'doubtful'],
    mine: 'I am confident that I can speak English well.',
    bookIds: ['daily', 'work'],
  }),
  w('confidence', {
    pos: 'n.',
    zh: '自信；信心；信任',
    en: 'the feeling that you can do things well',
    syllables: ['con', 'fi', 'dence'],
    forms: [{ k: 'formAdj', v: 'confident' }],
    examples: [{ text: 'Practice gives you confidence.', hl: 'confidence' }],
    syn: ['self-belief', 'trust'],
    ant: ['doubt'],
    bookIds: [],
  }),
  w('self-confident', {
    pos: 'adj.',
    zh: '自信的；有自信心的',
    en: 'sure of your own value and abilities',
    syllables: ['self', 'con', 'fi', 'dent'],
    examples: [{ text: 'He is a calm, self-confident speaker.', hl: 'self-confident' }],
    bookIds: ['daily'],
  }),
  w('reluctant', {
    pos: 'adj.',
    zh: '不情願的；勉強的',
    en: 'not wanting to do something',
    syllables: ['re', 'luc', 'tant'],
    forms: [
      { k: 'formNoun', v: 'reluctance' },
      { k: 'formAdv', v: 'reluctantly' },
    ],
    examples: [{ text: 'He was reluctant to ask for help.', hl: 'reluctant' }],
    syn: ['unwilling', 'hesitant'],
    ant: ['willing', 'eager'],
    bookIds: ['inbox', 'work'],
  }),
  w('appointment', {
    pos: 'n.',
    zh: '約會；預約；任命',
    en: 'a time you have agreed to meet someone',
    syllables: ['ap', 'point', 'ment'],
    forms: [{ k: 'formPlural', v: 'appointments' }],
    examples: [{ text: 'I have a doctor\'s appointment at three.', hl: 'appointment' }],
    syn: ['booking', 'meeting'],
    bookIds: ['inbox'],
  }),
  w('available', {
    pos: 'adj.',
    zh: '有空的；可取得的',
    en: 'free to use, buy or talk to',
    syllables: ['a', 'vail', 'a', 'ble'],
    forms: [{ k: 'formNoun', v: 'availability' }],
    examples: [{ text: 'Are you available on Friday?', hl: 'available' }],
    syn: ['free'],
    ant: ['busy', 'unavailable'],
    bookIds: ['inbox', 'work'],
  }),
  w('deadline', {
    pos: 'n.',
    zh: '截止日期',
    en: 'the time by which something must be done',
    syllables: ['dead', 'line'],
    forms: [{ k: 'formPlural', v: 'deadlines' }],
    examples: [{ text: 'The deadline for the report is Monday.', hl: 'deadline' }],
    bookIds: ['inbox', 'work'],
  }),
  w('colleague', {
    pos: 'n.',
    zh: '同事',
    en: 'a person you work with',
    syllables: ['col', 'league'],
    forms: [{ k: 'formPlural', v: 'colleagues' }],
    examples: [{ text: 'My colleague helped me with the project.', hl: 'colleague' }],
    syn: ['co-worker'],
    bookIds: ['work'],
  }),
  w('schedule', {
    pos: 'n.',
    zh: '行程表；時間表',
    en: 'a plan of when things will happen',
    syllables: ['sched', 'ule'],
    forms: [
      { k: 'formPlural', v: 'schedules' },
      { k: 'formVerb', v: 'schedule' },
    ],
    examples: [{ text: 'Let me check my schedule.', hl: 'schedule' }],
    syn: ['timetable', 'plan'],
    bookIds: ['work'],
  }),
  w('commute', {
    pos: 'v.',
    zh: '通勤',
    en: 'to travel to and from work regularly',
    syllables: ['com', 'mute'],
    forms: [
      { k: 'formThird', v: 'commutes' },
      { k: 'formPast', v: 'commuted' },
      { k: 'formIng', v: 'commuting' },
    ],
    examples: [{ text: 'I commute to work by train.', hl: 'commute' }],
    bookIds: ['work', 'daily'],
  }),
  w('laundry', {
    pos: 'n.',
    zh: '待洗衣物；洗衣',
    en: 'clothes that need to be washed',
    syllables: ['laun', 'dry'],
    examples: [{ text: 'I do the laundry on Sundays.', hl: 'laundry' }],
    bookIds: ['daily'],
  }),
  w('neighbor', {
    pos: 'n.',
    zh: '鄰居',
    en: 'a person who lives near you',
    syllables: ['neigh', 'bor'],
    forms: [{ k: 'formPlural', v: 'neighbors' }],
    examples: [{ text: 'Our neighbor has a friendly dog.', hl: 'neighbor' }],
    bookIds: ['daily', 'inbox'],
  }),
  w('checkout', { pos: 'n.', zh: '結帳櫃檯；結帳', en: 'the place in a shop where you pay', syllables: ['check', 'out'], examples: [{ text: 'Please pay at the checkout.', hl: 'checkout' }], bookIds: ['market'] }),
  w('receipt', { pos: 'n.', zh: '收據', en: 'a piece of paper that shows you paid', syllables: ['re', 'ceipt'], examples: [{ text: 'Can I have a receipt, please?', hl: 'receipt' }], bookIds: ['market', 'food'] }),
  w('groceries', { pos: 'n.', zh: '食品雜貨', en: 'food and other things you buy in a supermarket', syllables: ['gro', 'cer', 'ies'], examples: [{ text: 'I need to buy groceries after work.', hl: 'groceries' }], bookIds: ['market'] }),
  w('aisle', { pos: 'n.', zh: '走道；通道', en: 'a passage between rows of shelves or seats', syllables: ['aisle'], examples: [{ text: 'The rice is in aisle five.', hl: 'aisle' }], bookIds: ['market'] }),
  w('cashier', { pos: 'n.', zh: '收銀員', en: 'a person who takes your money in a shop', syllables: ['cash', 'ier'], examples: [{ text: 'The cashier gave me my change.', hl: 'cashier' }], bookIds: ['market'] }),
  w('discount', { pos: 'n.', zh: '折扣', en: 'a lower price than usual', syllables: ['dis', 'count'], examples: [{ text: 'Students get a ten percent discount.', hl: 'discount' }], bookIds: ['market'] }),
  w('coupon', { pos: 'n.', zh: '優待券', en: 'a ticket that lets you pay less', syllables: ['cou', 'pon'], examples: [{ text: 'I used a coupon for the milk.', hl: 'coupon' }], bookIds: ['market'] }),
  w('expire', { pos: 'v.', zh: '到期；過期', en: 'to stop being valid after a date', syllables: ['ex', 'pire'], forms: [{ k: 'formPast', v: 'expired' }], examples: [{ text: 'This yogurt expires tomorrow.', hl: 'expires' }], bookIds: ['market'] }),
  w('cart', { pos: 'n.', zh: '購物車', en: 'a metal basket on wheels used in a shop', syllables: ['cart'], examples: [{ text: 'Put the bags in the cart.', hl: 'cart' }], bookIds: ['market'] }),
  w('menu', { pos: 'n.', zh: '菜單', en: 'a list of food you can order', syllables: ['men', 'u'], examples: [{ text: 'Could we see the menu, please?', hl: 'menu' }], bookIds: ['food'] }),
  w('bill', { pos: 'n.', zh: '帳單', en: 'a paper that shows how much you must pay', syllables: ['bill'], examples: [{ text: 'Can we have the bill, please?', hl: 'bill' }], bookIds: ['food'] }),
  w('reservation', { pos: 'n.', zh: '預訂；訂位', en: 'an arrangement to keep a table for you', syllables: ['res', 'er', 'va', 'tion'], examples: [{ text: 'I have a reservation for two.', hl: 'reservation' }], syn: ['booking'], bookIds: ['food'] }),
  w('appetizer', { pos: 'n.', zh: '開胃菜', en: 'a small dish before the main meal', syllables: ['ap', 'pe', 'tiz', 'er'], examples: [{ text: 'We shared an appetizer.', hl: 'appetizer' }], syn: ['starter'], bookIds: ['food'] }),
  w('tip', { pos: 'n.', zh: '小費', en: 'extra money you give for good service', syllables: ['tip'], examples: [{ text: 'We left a tip for the waiter.', hl: 'tip' }], bookIds: ['food'] }),

  // ── 片語 ──
  p('run-out-of', 'run out of', {
    zh: '用完；耗盡；賣完',
    en: 'to use all of something so that none is left',
    forms: [
      { k: 'formThird', v: 'runs out of' },
      { k: 'formPast', v: 'ran out of' },
      { k: 'formIng', v: 'running out of' },
    ],
    examples: [
      { text: 'Sorry, we\'ve run out of fries.', hl: 'run out of', bookId: 'food' },
      { text: 'I ran out of time during the test.', hl: 'ran out of', bookId: 'daily' },
    ],
    similar: ['use up', 'be out of'],
    mine: 'We ran out of milk this morning.',
    bookIds: ['market', 'food', 'inbox'],
  }),
  p('give-up', 'give up', {
    zh: '放棄；戒除',
    en: 'to stop trying or stop doing something',
    forms: [
      { k: 'formThird', v: 'gives up' },
      { k: 'formPast', v: 'gave up' },
      { k: 'formIng', v: 'giving up' },
    ],
    examples: [
      { text: 'Don\'t give up — you\'re almost there!', hl: 'give up', bookId: 'daily' },
      { text: 'He gave up coffee last year.', hl: 'gave up' },
    ],
    similar: ['quit', 'stop'],
    bookIds: ['daily'],
  }),
  p('be-sure-of-oneself', 'be sure of oneself', {
    phraseKind: 'phraseOther',
    zh: '對自己有把握；有自信',
    en: 'to be confident in your own abilities',
    examples: [{ text: 'She is very sure of herself on stage.', hl: 'sure of herself' }],
    similar: ['be confident'],
    bookIds: [],
  }),
  p('call-in-sick', 'call in sick', {
    zh: '打電話請病假',
    en: 'to phone work to say you are ill',
    forms: [{ k: 'formPast', v: 'called in sick' }],
    examples: [{ text: 'I called in sick this morning.', hl: 'called in sick', bookId: 'work' }],
    bookIds: ['work'],
  }),
  p('take-a-day-off', 'take a day off', {
    zh: '請一天假',
    en: 'to not go to work for one day',
    forms: [{ k: 'formPast', v: 'took a day off' }],
    examples: [{ text: 'Can I take a day off next Friday?', hl: 'take a day off', bookId: 'work' }],
    bookIds: ['work'],
  }),
  p('pick-up', 'pick up', {
    zh: '接（人）；拿起；順便買',
    en: 'to collect someone or something',
    forms: [{ k: 'formPast', v: 'picked up' }],
    examples: [{ text: 'Can you pick up some bread on the way home?', hl: 'pick up', bookId: 'daily' }],
    bookIds: ['daily', 'market'],
  }),
  p('on-sale', 'on sale', {
    phraseKind: 'phraseOther',
    zh: '特價中',
    en: 'sold at a lower price than usual',
    examples: [{ text: 'These apples are on sale today.', hl: 'on sale', bookId: 'market' }],
    bookIds: ['market'],
  }),
  p('in-stock', 'in stock', {
    phraseKind: 'phraseOther',
    zh: '有現貨',
    en: 'available in a shop now',
    examples: [{ text: 'Is this size in stock?', hl: 'in stock', bookId: 'market' }],
    ant: ['out of stock'],
    bookIds: ['market'],
  }),
  p('to-go', 'to go', {
    phraseKind: 'phraseOther',
    zh: '外帶',
    en: 'food bought to eat somewhere else',
    examples: [{ text: 'A large latte to go, please.', hl: 'to go', bookId: 'food' }],
    similar: ['takeaway'],
    bookIds: ['food'],
  }),
  p('eat-out', 'eat out', {
    zh: '在外面吃飯',
    en: 'to eat at a restaurant instead of at home',
    forms: [{ k: 'formPast', v: 'ate out' }],
    examples: [{ text: 'We usually eat out on Fridays.', hl: 'eat out', bookId: 'food' }],
    bookIds: ['food', 'daily'],
  }),
]

export const getEntry = (id: string) => entries.find((e) => e.id === id)
export const getBook = (id: string) => books.find((b) => b.id === id)
export const entriesOf = (bookId: string) => entries.filter((e) => e.bookIds.includes(bookId))
// 假的「待複習」數：每本約一半
export const dueOf = (bookId: string) => Math.ceil(entriesOf(bookId).length / 2)

export function search(q: string): Entry[] {
  const s = q.trim().toLowerCase()
  if (!s) return []
  return entries.filter((e) => e.text.toLowerCase().includes(s) || e.zh.includes(q.trim()) || e.en.toLowerCase().includes(s))
}

// 最近搜尋（假資料）
export const recentSearches: { q: string; entryId?: string }[] = [
  { q: 'confident', entryId: 'confident' },
  { q: '自信' },
  { q: 'give up', entryId: 'give-up' },
  { q: 'reluctant', entryId: 'reluctant' },
]

// 匯入預覽（假資料）
type Note = { zh: string; en: string } | { key: 'noteAlready'; book: string } | { key: 'noteName' }
export const importPreview: { id: string; en: string; type: 'word' | 'phrase'; note: Note; on: boolean }[] = [
  { id: 'a', en: 'reluctant', type: 'word', note: { zh: '不情願的；勉強的', en: 'not wanting to do something' }, on: true },
  { id: 'b', en: 'appointment', type: 'word', note: { zh: '約會；預約；任命', en: 'a time you have agreed to meet someone' }, on: true },
  { id: 'c', en: 'run out of', type: 'phrase', note: { zh: '用完；耗盡', en: 'to use all of something' }, on: true },
  { id: 'd', en: 'available', type: 'word', note: { zh: '有空的；可取得的', en: 'free to use, buy or talk to' }, on: true },
  { id: 'e', en: 'deadline', type: 'word', note: { zh: '截止日期', en: 'the time by which something must be done' }, on: true },
  { id: 'f', en: 'confident', type: 'word', note: { key: 'noteAlready', book: 'daily' }, on: false },
  { id: 'g', en: 'Mr. Lin', type: 'word', note: { key: 'noteName' }, on: false },
]
