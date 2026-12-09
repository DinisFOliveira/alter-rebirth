/** A picture for a food, guessed from words in its name (English and Portuguese). Null when nothing fits. */
const RULES = [
  [/\b(ovos?|eggs?|omelete?|omelette)\b/, '🥚'],
  [/\b(sandes|sandwich|tosta mista)\b/, '🥪'],
  [/\b(pao|paes|bread|toast|tosta|bagel|baguete|broa)\b/, '🍞'],
  [/\b(empadao|pie|tarte|quiche)\b/, '🥧'],
  [/\b(pizza)\b/, '🍕'],
  [/\b(hamburguer|hamburger|burger)\b/, '🍔'],
  [/\b(wrap|burrito|tortilha)\b/, '🌯'],
  [/\b(massa|pasta|esparguete|spaghetti|macarrao|lasanha|lasagna|penne|noodles?)\b/, '🍝'],
  [/\b(arroz|rice|risotto)\b/, '🍚'],
  [/\b(sopa|soup|caldo)\b/, '🍲'],
  [/\b(salada|salad|alface|lettuce)\b/, '🥗'],
  [/\b(frango|chicken|peru|turkey|asas?)\b/, '🍗'],
  [/\b(fiambre|presunto|ham|chourico|salsichas?|sausages?|bacon|salame)\b/, '🌭'],
  [/\b(carne|beef|bife|steak|porco|pork|vitela|novilho)\b/, '🥩'],
  [/\b(atum|tuna|peixe|fish|bacalhau|cod|salmao|salmon|sardinhas?|pescada|dourada|robalo)\b/, '🐟'],
  [/\b(camarao|shrimp|prawns?|marisco)\b/, '🦐'],
  [/\b(queijo|cheese|mozzarella|flamengo)\b/, '🧀'],
  [/\b(iogurte|yogh?urt|skyr|kefir)\b/, '🥛'],
  [/\b(leite|milk)\b/, '🥛'],
  [/\b(manteiga|butter)\b/, '🧈'],
  [/\b(aveia|oats?|cereais|cereal|granola|muesli|papas)\b/, '🥣'],
  [/\b(whey|proteina|protein|batido|shake)\b/, '🥤'],
  [/\b(sumo|juice)\b/, '🧃'],
  [/\b(cafe|coffee|espresso|cappuccino|latte)\b/, '☕'],
  [/\b(cha|tea)\b/, '🍵'],
  [/\b(cerveja|beer)\b/, '🍺'],
  [/\b(vinho|wine)\b/, '🍷'],
  [/\b(chocolate|cacau|cocoa)\b/, '🍫'],
  [/\b(bolachas?|cookies?|biscoitos?|biscuits?)\b/, '🍪'],
  [/\b(bolo|cake|queque|muffin|croissant|pastel|nata)\b/, '🧁'],
  [/\b(gelado|ice cream)\b/, '🍨'],
  [/\b(mel|honey)\b/, '🍯'],
  [/\b(amendoins?|peanuts?|nozes|nuts?|amendoas?|almonds?|cajus?|cashews?)\b/, '🥜'],
  [/\b(batatas?|potato(es)?|fries|chips)\b/, '🥔'],
  [/\b(abacate|avocado)\b/, '🥑'],
  [/\b(tomates?|tomato(es)?)\b/, '🍅'],
  [/\b(cenouras?|carrots?)\b/, '🥕'],
  [/\b(brocolos?|broccoli)\b/, '🥦'],
  [/\b(kiwis?)\b/, '🥝'],
  [/\b(bananas?)\b/, '🍌'],
  [/\b(macas?|apples?)\b/, '🍎'],
  [/\b(peras?|pears?)\b/, '🍐'],
  [/\b(laranjas?|oranges?|tangerinas?)\b/, '🍊'],
  [/\b(morangos?|strawberr(y|ies))\b/, '🍓'],
  [/\b(uvas?|grapes?)\b/, '🍇'],
  [/\b(fruta|fruit)\b/, '🍑'],
];

export function foodEmoji(name) {
  const n = String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '');
  for (const [re, emoji] of RULES) if (re.test(n)) return emoji;
  return null;
}
