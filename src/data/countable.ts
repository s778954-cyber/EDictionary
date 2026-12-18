// 名詞「可數／不可數」標籤（[C]／[U]）。
// ECDICT 沒有可數／不可數的資料，複數欄也不可靠（會有 equipments、moneys、rices），所以：
//   1. 先看下面手整理的清單（常用 A1–B2 名詞）：不可數、看意思、只有複數。
//   2. 不在清單、字典主要詞性是名詞、而且字典有列複數（s:）→ 可數。
//   3. 其他不顯示（寧可不標，也不要標錯）。
import { lookup, mainPos } from './dict'

export type Countability = 'C' | 'U' | 'CU' | 'P'
export type CountInfo = { kind: Countability; note?: { zh: string; en: string } }

// 不可數（一整團、總稱、摸不到又分不開的）
const U = new Set(
  `advice information equipment furniture luggage baggage money news homework housework knowledge research evidence
  progress traffic weather music rice bread butter milk juice sugar salt flour meat oil soup honey jam garbage rubbish
  trash pollution scenery accommodation permission fun luck health happiness anger courage patience safety security
  behavior behaviour electricity air oxygen snow rain ice sunshine heat cash clothing jewelry jewellery machinery mail
  software hardware feedback stuff gold silver plastic cotton wool leather grammar math maths mathematics physics
  economics transport transportation employment unemployment insurance education entertainment violence poverty peace
  freedom love stress damage dust dirt mud sand smoke steam blood sweat toothpaste shampoo pasta spaghetti bacon ham
  beef pork seafood yogurt yoghurt cream ketchup mayonnaise garlic spinach popcorn alcohol cutlery crockery laundry
  parking shopping cooking cleaning training overtime applause publicity advertising marketing wealth nature help
  nonsense harm attention access energy kindness honesty intelligence wisdom loyalty respect trust vocabulary garbage
  rubbish sugar cereal broccoli lettuce mustard vinegar sauce gravy toast tofu wifi internet underwear footwear
  silverware tableware stationery merchandise produce cardboard concrete cement steel aluminium aluminum`
    .split(/\s+/)
    .filter(Boolean),
)

// 兩種都可以，意思不一樣（[C/U]）
const CU: Record<string, [string, string]> = {
  experience: ['經驗（累積的）不可數；一次經歷可數：a great experience', 'skill you build up = U; one event = C (a great experience)'],
  time: ['時間不可數；次數可數：three times', 'time in general = U; occasions = C (three times)'],
  work: ['工作（泛指）不可數；作品可數：works of art。一份工作用 a job', 'work in general = U; works of art = C. For one position, say a job'],
  room: ['空間不可數：no room；房間可數：two rooms', 'space = U (no room); a bedroom etc. = C'],
  paper: ['紙不可數；報紙、報告可數：a paper', 'the material = U; a newspaper or report = C'],
  glass: ['玻璃不可數；玻璃杯可數：two glasses of water', 'the material = U; a drinking glass = C'],
  coffee: ['咖啡不可數；點餐說「兩杯」可以 two coffees', 'the drink = U; ordering cups = C (two coffees)'],
  tea: ['茶不可數；點餐說「兩杯」可以 two teas', 'the drink = U; ordering cups = C (two teas)'],
  water: ['水不可數；點餐說「兩杯」可以 two waters', 'the liquid = U; ordering glasses = C (two waters)'],
  beer: ['啤酒不可數；點餐說「兩杯」可以 two beers', 'the drink = U; ordering glasses = C (two beers)'],
  wine: ['酒不可數；各種酒可數：French wines', 'the drink = U; kinds of wine = C'],
  juice: ['果汁不可數；點餐說「兩杯」可以 two juices', 'the drink = U; ordering glasses = C'],
  chicken: ['雞肉不可數；一隻雞可數：two chickens', 'the meat = U; the animal = C'],
  fish: ['魚肉不可數；一條魚可數（複數通常還是 fish）', 'the food = U; the animal = C (plural usually fish)'],
  lamb: ['羊肉不可數；小羊可數', 'the meat = U; the animal = C'],
  cake: ['一塊蛋糕 some cake 不可數；整個蛋糕可數：a birthday cake', 'a slice = U (some cake); a whole cake = C'],
  pizza: ['一些披薩 some pizza 不可數；一整個披薩可數：two pizzas', 'some slices = U; whole pizzas = C'],
  chocolate: ['巧克力不可數；一顆巧克力可數：a box of chocolates', 'the food = U; single sweets = C'],
  cheese: ['起司不可數；各種起司可數：French cheeses', 'the food = U; kinds of cheese = C'],
  food: ['食物（統稱）不可數；各種食物可數：healthy foods', 'food in general = U; kinds of food = C'],
  fruit: ['水果（統稱）不可數：some fruit；各種水果可數', 'fruit in general = U (some fruit); kinds of fruit = C'],
  hair: ['頭髮（整頭）不可數：long hair；一根頭髮可數：a hair', 'all the hair on your head = U; one single hair = C'],
  business: ['生意不可數：Business is good；一家公司可數：two businesses', 'trade = U; a company = C'],
  noise: ['噪音不可數；一個聲響可數：a strange noise', 'noise in general = U; one sound = C'],
  light: ['光不可數；燈可數：turn off the lights', 'brightness = U; a lamp = C'],
  space: ['空間不可數；一個位置可數：a parking space', 'empty area = U; one place = C (a parking space)'],
  change: ['零錢不可數：Keep the change；改變可數：a big change', 'coins = U (keep the change); something different = C'],
  pepper: ['胡椒不可數；一顆甜椒可數：two peppers', 'the spice = U; the vegetable = C'],
  wood: ['木頭不可數；樹林可數：the woods', 'the material = U; a forest = C (the woods)'],
  iron: ['鐵不可數；熨斗可數：an iron', 'the metal = U; the tool for clothes = C'],
  pain: ['疼痛（泛指）不可數；一陣痛可數：chest pains', 'pain in general = U; a specific ache = C'],
  fear: ['恐懼（泛指）不可數；某種害怕可數：a fear of dogs', 'fear in general = U; a specific fear = C'],
  art: ['藝術不可數；一門技藝可數：the art of cooking', 'art in general = U; a skill = C'],
  history: ['歷史不可數；一個人或地方的經歷可數：a long history', 'the subject = U; the past of something = C'],
  language: ['語言（泛指）可不可數都有；一種語言可數：two languages', 'language in general = U; a language = C'],
  life: ['生命、生活（泛指）不可數；一個人的一生可數：two lives', 'life in general = U; one person\'s life = C'],
  sleep: ['睡眠不可數；睡一覺可數：a good sleep', 'sleep in general = U; one period = C (a good sleep)'],
  rest: ['休息不可數；休息一下可數：take a rest', 'rest in general = U; a break = C (take a rest)'],
  gas: ['瓦斯、汽油不可數；各種氣體可數', 'fuel = U; kinds of gas = C'],
  confidence: ['自信不可數', 'self-belief = U'],
  income: ['收入通常可數：a good income；也可泛指不可數', 'usually C (a good income)'],
  shampoo: ['洗髮精不可數；各種洗髮精可數', 'the liquid = U; kinds or bottles = C'],
  soap: ['肥皂不可數：a bar of soap', 'U; say a bar of soap'],
}

// 本身就是複數，沒有單數用法（動詞用 are）
const P = new Set(
  'clothes jeans pants trousers shorts scissors police people goods sunglasses headphones earphones pajamas pyjamas tongs groceries'.split(' '),
)

export function countability(word: string): CountInfo | undefined {
  const w = word.trim().toLowerCase()
  if (!w || w.includes(' ')) return undefined
  if (P.has(w)) return { kind: 'P' }
  const cu = CU[w]
  if (cu) return { kind: 'CU', note: { zh: cu[0], en: cu[1] } }
  if (U.has(w)) return { kind: 'U' }
  const d = lookup(w)
  if (!d || d.type !== 'word' || mainPos(d.zh) !== 'n.') return undefined
  if (/(^|\/)s:/.test(d.exchange)) return { kind: 'C' }
  return undefined
}
