// 連網補查：Free Dictionary API（免費、不用金鑰）。
// 只在你按「連網補查」或把字存進單字本時用一次；抓到的例句、音檔存在手機，之後離線也有。
export type OnlineResult = { en: string; pos: string; examples: string[]; audio?: string }

const POS: Record<string, string> = { noun: 'n.', verb: 'v.', adjective: 'adj.', adverb: 'adv.', preposition: 'prep.', conjunction: 'conj.', pronoun: 'pron.', interjection: 'int.' }

type ApiEntry = {
  phonetics?: { audio?: string }[]
  meanings?: { partOfSpeech?: string; definitions?: { definition?: string; example?: string }[] }[]
}

export async function fetchOnline(text: string, preferPos = ''): Promise<OnlineResult | null> {
  if (!navigator.onLine) return null
  try {
    const r = await fetch(`https://api.dictionaryapi.dev/api/v2/entries/en/${encodeURIComponent(text)}`)
    if (!r.ok) return null
    const data = (await r.json()) as ApiEntry[]
    const meanings = data.flatMap((d) => d.meanings ?? [])
    const main = meanings.find((m) => POS[m.partOfSpeech ?? ''] === preferPos) ?? meanings[0]
    const examples = meanings.flatMap((m) => (m.definitions ?? []).map((d) => d.example).filter((x): x is string => !!x)).slice(0, 3)
    const audios = data.flatMap((d) => d.phonetics ?? []).map((p) => p.audio).filter((a): a is string => !!a)
    return {
      en: main?.definitions?.[0]?.definition ?? '',
      pos: POS[main?.partOfSpeech ?? ''] ?? '',
      examples,
      audio: audios.find((a) => a.includes('-us.')) ?? audios[0],
    }
  } catch {
    return null
  }
}

/** 下載音檔存起來；抓不到（例如 404）就回傳 undefined，之後改用手機語音 */
export async function fetchAudio(url?: string): Promise<Blob | undefined> {
  if (!url) return undefined
  try {
    const r = await fetch(url)
    if (!r.ok) return undefined
    const b = await r.blob()
    return b.size > 1000 ? b : undefined
  } catch {
    return undefined
  }
}
