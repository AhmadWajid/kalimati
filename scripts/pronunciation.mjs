// The MSA tokenizer expects fatḥatan on the support alif and a short initial article.
export function pronunciation(text) {
  return text.normalize('NFC')
    .replace(/ـ/g, '')
    .replace(/([ً-ِ])ّ/gu, 'ّ$1')
    .replace(/ًا/gu, 'اً')
    .replace(/(^|[.!؟?،]\s*)ال(?=[ء-يْ])/gu, '$1اَل')
    .replace(/اَ?للّ[َٰ]*ه/gu, match => match.slice(0, match.indexOf("ل")) + "للَّاه")
    .replace(/هَٰ?ؤُلَاءِ/gu, 'هَاؤُلَاءِ')
    .replace(/…/g, '...')
    .trim()
}
