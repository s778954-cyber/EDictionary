// 沒有附型別的小套件，在這裡簡單宣告。
declare module 'hypher' {
  export default class Hypher {
    constructor(language: unknown)
    hyphenate(word: string): string[]
  }
}
declare module 'hyphenation.en-us' {
  const patterns: unknown
  export default patterns
}
