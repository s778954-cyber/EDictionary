// 發音：有存好的音檔就播音檔，沒有就用手機內建的美式語音（離線也能用）。
let voice: SpeechSynthesisVoice | null | undefined

function pickVoice() {
  if (voice !== undefined || !('speechSynthesis' in window)) return voice
  const list = speechSynthesis.getVoices().filter((v) => v.lang.replace('_', '-').startsWith('en-US'))
  if (!list.length) return null // 語音清單還沒載好，先只設定語言
  voice = list.find((v) => /samantha/i.test(v.name)) ?? list.find((v) => v.localService) ?? list[0]
  return voice
}

export function speak(text: string, audio?: Blob) {
  if (audio) {
    const u = URL.createObjectURL(audio)
    const a = new Audio(u)
    a.onended = () => URL.revokeObjectURL(u)
    a.play().catch(() => speakTts(text))
    return
  }
  speakTts(text)
}

function speakTts(text: string) {
  if (!('speechSynthesis' in window)) return
  speechSynthesis.cancel()
  const u = new SpeechSynthesisUtterance(text)
  u.lang = 'en-US'
  u.rate = 0.9
  const v = pickVoice()
  if (v) u.voice = v
  speechSynthesis.speak(u)
}
