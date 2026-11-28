// 例句核對：LanguageTool 公開 API（免費、不用金鑰）。
// 規則：每個 IP 每分鐘 20 次、禁止自動送出，所以只在你按「檢查例句」時才送，一次一句。
export type GrammarIssue = { message: string; bad: string; fixes: string[] }
export type GrammarError = 'offline' | 'limit' | 'fail'

type LtMatch = { message: string; offset: number; length: number; replacements?: { value: string }[] }

/** 檢查一句英文；失敗時丟出 GrammarError 的其中一種字串 */
export async function checkGrammar(text: string): Promise<GrammarIssue[]> {
  if (!navigator.onLine) throw 'offline' satisfies GrammarError
  let r: Response
  try {
    r = await fetch('https://api.languagetool.org/v2/check', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'application/json' },
      body: new URLSearchParams({ text, language: 'en-US' }),
    })
  } catch {
    throw 'offline' satisfies GrammarError
  }
  if (r.status === 429) throw 'limit' satisfies GrammarError
  if (!r.ok) throw 'fail' satisfies GrammarError
  const data = (await r.json()) as { matches?: LtMatch[] }
  return (data.matches ?? []).map((m) => ({
    message: m.message,
    bad: text.slice(m.offset, m.offset + m.length),
    fixes: (m.replacements ?? []).slice(0, 3).map((x) => x.value),
  }))
}
