/** Narrow, deterministic notation equivalence for written time quantities.
 * This is not factual verification: citation, actor, condition and unit review remain mandatory.
 * Compound/decimal quantities are intentionally not inferred from isolated words. */
const forms = [
 ['zero','nolla','nollan','nollaa','noll','ноль','нуля'],
 ['one','yksi','yhden','yhtä','один','одного','одна','одной'],
 ['two','kaksi','kahden','kahta','två','два','две','двух'],
 ['three','kolme','kolmen','kolmea','tre','три','трех','трёх'],
 ['four','neljä','neljän','neljää','fyra','четыре','четырех','четырёх'],
 ['five','viisi','viiden','viittä','fem','пять','пяти'],
 ['six','kuusi','kuuden','kuutta','sex','шесть','шести'],
 ['seven','seitsemän','seitsemää','sju','семь','семи'],
 ['eight','kahdeksan','kahdeksaa','åtta','восемь','восьми'],
 ['nine','yhdeksän','yhdeksää','nio','девять','девяти'],
 ['ten','kymmenen','kymmentä','tio','десять','десяти'],
 ['eleven','yksitoista','yhdentoista','elva','одиннадцать','одиннадцати'],
 ['twelve','kaksitoista','kahdentoista','tolv','двенадцать','двенадцати'],
];
const values = new Map(forms.flatMap((words,n)=>words.map(word=>[word,String(n)] as const)));
const units = 'seconds?|minutes?|hours?|days?|weeks?|months?|years?|sekunti(?:a|n)?|minuutti(?:a|n)?|tunti(?:a|n)?|tunnin|päiv(?:ä|ää|än)|viikko(?:a)?|viikon|kuukau(?:tta|den)|kuukausi|vuosi|vuotta|vuoden|sekunder?|minuter?|timmar?|dagar?|veckor?|månader?|år|секунд(?:а|ы)?|минут(?:а|ы)?|час(?:а|ов)?|день|дня|дней|недел(?:я|и|ь)|месяц(?:а|ев)?|год|года|лет';
const expression = new RegExp(`(?<![\\p{L}\\p{N}])(${[...values.keys()].join('|')})[\\s-]+(?:${units})(?![\\p{L}\\p{N}])`,'giu');
const compound = /(?:\d|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|million|point|and|plus|minus|negative|och|hundra|tusen|komma|ja|sata|tuhat|pilkku|miinus|и|сто|тысяч|миллион|запятая|минус)\s*$/iu;
export function writtenTimeQuantities(text:string):string[]{
 const result:string[]=[];
 for(const match of text.matchAll(expression)){
  const before=text.slice(0,match.index).trimEnd();
  if(compound.test(before) || /[+−‐‑-]\s*$/u.test(before))continue;
  result.push(values.get(match[1].toLowerCase())!);
 }
 return result;
}
