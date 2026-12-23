// Pizzaabend – gezeichnete Zutaten: Formen für die Pizza, Symbole für Kacheln/Listen, Erkennung am Namen
//
// Eine Zutat kann eine feste Zeichnung haben (`draw` = Schlüssel aus DRAWINGS). Ohne `draw` gilt wie früher:
// Symbol = Emoji (`icon`), auf der Pizza die zum Namen passende Zeichnung.
// Schlüssel nie umbenennen oder entfernen – sie stehen in gespeicherten Zutaten, Bestellungen und Sicherungen.
const NS = 'http://www.w3.org/2000/svg';

// ---------- Welche Zeichnung passt zum Namen? (Reihenfolge zählt: Spezielles zuerst) ----------
const KINDS = [
  [/chili-?öl|scharfes öl/, 'chilioil'],
  [/balsam/, 'balsamic'],
  [/bbq|barbecue|grillsauce/, 'bbq'],
  [/honig|miele/, 'honey'],
  [/pesto/, 'pesto'],
  [/öl$|öl\b|oel$|\bolio\b/, 'drizzle'],
  [/tomatensauce|sugo|passata|pomodoro|tomatensoße|pizzasauce/, 'sauce'],
  [/creme|crème|schmand|sauerrahm|bianca|frischkäse/, 'cream'],
  [/burrata|stracciatella/, 'burrata'],
  [/parmesan|grana|pecorino|splitter/, 'parm'],
  [/gorgonzola|blauschimmel|roquefort/, 'gorgo'],
  [/feta|schafskäse|hirtenkäse/, 'feta'],
  [/ricotta|ziegen/, 'ricotta'],
  [/scamorza|provola|räucherkäse/, 'scamorza'],
  [/mozzarella|fior di latte|käse|kaese|taleggio|cheddar|gouda/, 'cheese'],
  [/nduja/, 'nduja'],
  [/schiacciata|spianata|ventricina|pepperoni|chorizo|diavola|salami.*(scharf|pikant|piccant|chili)|(scharf|pikant|piccant|chili).*salami/, 'salamihot'],
  [/salami/, 'salami'],
  [/salsiccia|bratwurst|wurst/, 'salsiccia'],
  [/mortadella/, 'mortadella'],
  [/bresaola/, 'bresaola'],
  [/prosciutto cotto|cotto/, 'ham'],
  [/prosciutto|crudo|parma|serrano|rohschinken|san daniele/, 'crudo'],
  [/speck|bacon|pancetta|guanciale/, 'speck'],
  [/schinken/, 'ham'],
  [/hähnchen|huhn|hühn|pute|chicken|pollo/, 'chicken'],
  [/hack|bolognese|ragù|ragu/, 'mince'],
  [/garnel|shrimp|scampi|gamber|krabbe/, 'shrimp'],
  [/lachs|salmone/, 'salmon'],
  [/muschel|vongole|cozze|meeresfr/, 'mussel'],
  [/calamar|tintenfisch|sepia|pulpo|oktopus/, 'squid'],
  [/sardell|anchovi|acciug/, 'anchovy'],
  [/thunfisch|tonno|fisch/, 'tuna'],
  [/trüffel|tartuf/, 'truffle'],
  [/steinpilz|porcini|pfifferling|austernpilz/, 'porcini'],
  [/pilz|champignon|funghi/, 'mush'],
  [/grüne olive|olive.*grün/, 'olivegreen'],
  [/olive/, 'olive'],
  [/jalape/, 'jalapeno'],
  [/peperoncin|chili|pfefferon/, 'chili'],
  [/\brote?r? (spitz)?paprika/, 'pepperred'],
  [/\bgelbe?r? (spitz)?paprika/, 'pepperyellow'],
  [/paprika|peperon/, 'pepper'],
  [/knoblauch|aglio/, 'garlic'],
  [/frühlingszwiebel|lauch|porree/, 'scallion'],
  [/zwiebel|cipoll|schalott/, 'onion'],
  [/rucola|rauke/, 'rocket'],
  [/radicchio/, 'radicchio'],
  [/brokkoli|broccoli|friarielli|cima di rapa/, 'broccoli'],
  [/spinat|mangold|grünkohl/, 'spinach'],
  [/rosmarin/, 'rosemary'],
  [/oregano|thymian|majoran|kräuter/, 'oregano'],
  [/basilik|petersil|minze|salbei/, 'basil'],
  [/spargel/, 'asparagus'],
  [/mais\b|\bcorn/, 'corn'],
  [/getrocknete tomat|tomat.*getrocknet|trockentomat/, 'sundried'],
  [/gelbe.*tomat|datterini gial/, 'tomatoyellow'],
  [/tomate|cherry|datterini/, 'tomato'],
  [/ananas/, 'pine'],
  [/kapern/, 'caper'],
  [/\bei\b|\beier/, 'egg'],
  [/artischock/, 'artichoke'],
  [/aubergine|melanzan/, 'aubergine'],
  [/zucchini/, 'zucchini'],
  [/kartoffel|patat/, 'potato'],
  [/kürbis|zucca/, 'pumpkin'],
  [/bohne/, 'beans'],
  [/erbse/, 'peas'],
  [/avocado/, 'avocado'],
  [/birne/, 'pear'],
  [/feige/, 'fig'],
  [/cranberr|preiselbeer/, 'cranberry'],
  [/pistazi|pistacchi/, 'pistachio'],
  [/pinienkern|pinoli/, 'pinenut'],
  [/nuss|nüsse|mandel/, 'walnut'],
];
export function kindOf(name) {
  const n = (name || '').toLowerCase();
  for (const [re, k] of KINDS) if (re.test(n)) return k;
  return 'emoji';
}

// ---------- Formen (Mittelpunkt 0,0) – n = Name in Kleinbuchstaben, k = laufende Nummer des Stücks ----------
const MOZZA = [
  '<path d="M-13 -3C-12 -12 3 -14 11 -7S12 9 2 11-14 7-13-3Z" fill="#FFFBEF" stroke="#F0DDAE" stroke-width="1.4"/><path d="M-8 -4Q-2 -9 5 -6" stroke="#fff" stroke-width="2.4" fill="none" stroke-linecap="round"/><ellipse cx="4" cy="4" rx="3" ry="1.8" fill="#E9B768" opacity=".55"/>',
  '<path d="M-11 -7C-5 -13 9 -10 12 -2S5 11-3 10-16 1-11-7Z" fill="#FFF9EA" stroke="#F0DDAE" stroke-width="1.4"/><ellipse cx="-4" cy="2" rx="2.6" ry="1.7" fill="#E0A552" opacity=".55"/><ellipse cx="4" cy="-3" rx="1.8" ry="1.2" fill="#E9B768" opacity=".5"/>',
  '<path d="M-9 -8C0 -13 13 -6 11 3S0 13-7 8-15-3-9-8Z" fill="#FFFCF3" stroke="#F0DDAE" stroke-width="1.4"/><path d="M-5 5Q1 8 6 4" stroke="#F3E4BF" stroke-width="2" fill="none" stroke-linecap="round"/><ellipse cx="2" cy="-4" rx="2.4" ry="1.5" fill="#E9B768" opacity=".45"/>',
];
const tomato = (a, b, c) => `<circle r="7" fill="${a}"/><circle r="4.8" fill="${b}"/><path d="M0 -4.6V4.6M-4 -2.3L4 2.3M-4 2.3L4 -2.3" stroke="${a}" stroke-width="1"/><circle cx="-2" cy="0" r=".8" fill="${c}"/><circle cx="2" cy="0" r=".8" fill="${c}"/><circle cx="1" cy="2.6" r=".7" fill="${c}"/><circle cx="-1" cy="-2.6" r=".7" fill="${c}"/>`;
const SHAPE = {
  // Käse
  cheese: (n, k = 0) => MOZZA[k % 3],
  scamorza: () => '<path d="M-10 -5C-4 -11 9 -9 11 0S1 10-6 8-14 1-10-5Z" fill="#F6DFA6" stroke="#B97A34" stroke-width="2"/><ellipse cx="2" cy="1" rx="3" ry="1.8" fill="#D79A4B" opacity=".5"/>',
  gorgo: () => '<path d="M-9 -2C-8 -8 3 -9 8 -4S7 7 0 8-10 5-9-2Z" fill="#F4EEDC" stroke="#D6CAA6" stroke-width="1"/><path d="M-5 -1Q-1 2 3 -2M-2 4Q1 2 4 4" stroke="#55799A" stroke-width="1.5" fill="none"/>',
  parm: () => '<path d="M-7 -2L5 -5 7 0-6 4Z" fill="#F5E3B3" stroke="#CDAE6B" stroke-width=".8"/>',
  feta: () => '<path d="M-6 -4L3 -7 7 -2-2 1Z" fill="#fff" stroke="#D9D2BF" stroke-width=".8"/><path d="M-6 -4L-2 1-1 7-6 2ZM-2 1L7-2 7 4-1 7Z" fill="#F1ECDD" stroke="#D9D2BF" stroke-width=".8"/>',
  ricotta: () => '<path d="M-8 3C-11 -3 -5 -8 0 -6 5 -10 11 -3 8 3S-5 9-8 3Z" fill="#FFFEFA" stroke="#DED5BD" stroke-width="1"/><path d="M-4 1Q0 -4 4 1" stroke="#E9E1CB" stroke-width="1.4" fill="none"/>',
  burrata: () => '<circle r="19" fill="#FFFEF8" stroke="#E3D8BA" stroke-width="2"/><path d="M-10 -6Q0 -14 10 -6" stroke="#EFE7D2" stroke-width="3" fill="none"/><circle cx="-6" cy="-7" r="4" fill="#fff"/>',
  // Fleisch
  salami: () => '<circle r="9.5" fill="#B12A30" stroke="#7E1A20" stroke-width="1.2"/><circle cx="-3" cy="-2" r="1.5" fill="#F3C1B0"/><circle cx="3" cy="2.5" r="1.3" fill="#F3C1B0"/><circle cx="2" cy="-4" r="1" fill="#F3C1B0"/><circle cx="-2" cy="4" r="1" fill="#F3C1B0"/>',
  salamihot: () => '<circle r="10" fill="#C2331C" stroke="#7A190D" stroke-width="1.4"/><circle cx="-5" cy="-4" r="1.5" fill="#F6C3A2"/><circle cx="5.5" cy="4" r="1.4" fill="#F6C3A2"/><circle cx="-1" cy="7" r="1.1" fill="#F6C3A2"/><circle cx="-7" cy="2" r=".9" fill="#F6C3A2"/><path d="M4.5 -5C5 0 0 4 -5 3.5-1 2 .5-1 1.5-5.5Z" fill="#FF6A2B" stroke="#7A190D" stroke-width=".8" stroke-linejoin="round"/><path d="M3 -5.2Q3.4 -8 5.6 -8.2" stroke="#3E8B2F" stroke-width="1.7" fill="none" stroke-linecap="round"/>',
  salsiccia: () => '<path d="M-7 -3C-5 -8 2 -8 6 -5S9 4 3 7-8 5-7-3Z" fill="#A9613C" stroke="#77391C" stroke-width="1"/><circle cx="-2" cy="-2" r="1.2" fill="#E3AE8C"/><circle cx="3" cy="1" r="1.1" fill="#E3AE8C"/><circle cx="-1" cy="3.5" r=".8" fill="#5E7A2A"/>',
  mortadella: () => '<circle r="11" fill="#F5B9B7" stroke="#D98A8C" stroke-width="1.4"/><rect x="-6" y="-5" width="3.4" height="3" rx=".8" fill="#FFF3EE"/><rect x="3" y="1" width="3.4" height="3" rx=".8" fill="#FFF3EE"/><rect x="-4" y="4" width="2.6" height="2.4" rx=".7" fill="#FFF3EE"/><ellipse cx="2.5" cy="-5" rx="1.7" ry="1.1" fill="#8DB04A"/><ellipse cx="-1" cy="0" rx="1.6" ry="1.1" fill="#8DB04A"/>',
  ham: () => '<path d="M-10 -5Q-4 -8 2 -5T10 -4L9 5Q3 8-3 5T-10 5Z" fill="#F2A3A7" stroke="#D0707A" stroke-width="1"/><path d="M-7 1Q0 -2 7 1" stroke="#FBD3D2" stroke-width="1.5" fill="none"/>',
  crudo: () => '<path d="M-13 -2C-7 -10 0 4 6 -4S14 -1 13 3C8 10 1-3-5 5S-14 3-13-2Z" fill="#DB6470" stroke="#B4454F" stroke-width=".8"/><path d="M-11 -1C-6 -7 0 3 6 -3" stroke="#FBE3E0" stroke-width="1.8" fill="none"/>',
  bresaola: () => '<path d="M-11 0C-10 -8 2 -10 8 -6S12 5 5 8-12 7-11 0Z" fill="#7D1F2B" stroke="#511019" stroke-width="1"/><path d="M-7 1Q-2 -4 6 -2M-4 5Q1 2 6 3" stroke="#C06A72" stroke-width="1" fill="none"/>',
  speck: () => '<path d="M-12 -4Q-6 -8 0 -4T12 -4V4Q6 0 0 4T-12 4Z" fill="#B8433F" stroke="#7E2523" stroke-width="1"/><path d="M-12 -1Q-6 -5 0 -1T12 -1" stroke="#FBE2D6" stroke-width="2.4" fill="none"/>',
  chicken: () => '<path d="M-9 -2C-7 -8 4 -8 8 -4S8 6 1 7-11 4-9-2Z" fill="#EFC98F" stroke="#C3914E" stroke-width="1"/><path d="M-5 -4L-2 4M0 -6L3 4M5 -5L6 2" stroke="#9A6329" stroke-width="1.2" stroke-linecap="round"/>',
  mince: () => '<path d="M-7 -1C-7 -5 -2 -5 -1 -2S-6 3-7-1Z" fill="#8A4A2B"/><path d="M0 -4C2 -8 7 -5 6 -2S0 0 0-4Z" fill="#9C5735"/><path d="M-3 4C-2 0 4 1 4 4S-3 9-3 4Z" fill="#7A3F23"/>',
  // Fisch
  tuna: () => '<path d="M-7 -3C-3 -7 4 -6 7 -2 5 3 1 6-4 5-8 3-9 0-7-3Z" fill="#CFA58A" stroke="#A37658" stroke-width=".9"/><path d="M-4 -1L3 -2M-3 2L4 1" stroke="#A37658" stroke-width=".8"/>',
  salmon: () => '<path d="M-11 -2C-6 -8 6 -7 11 -3L9 4C3 8-7 7-11 3Z" fill="#F68E5E" stroke="#D86A3C" stroke-width="1"/><path d="M-7 -4L-4 5M-1 -6L1 6M5 -5L6 5" stroke="#FFD9C2" stroke-width="1.3"/>',
  anchovy: () => '<path d="M-11 0C-6 -3 5 -3 9 0 5 3-6 3-11 0ZM9 0L12 -3 12 3Z" fill="#8A7768" stroke="#4E4038" stroke-width=".7"/><path d="M-8 -.4Q0 -1.8 7 -.4" stroke="#D3C6BB" stroke-width=".8" fill="none"/>',
  shrimp: () => '<path d="M7 -5A7.5 7.5 0 1 0 5 6" fill="none" stroke="#F0835F" stroke-width="5" stroke-linecap="round"/><path d="M2.5 -8L1.5 -4M-4 -6.5L-2 -3M-8 -1L-4 -.5M-5.5 5L-3 2.5" stroke="#FFD5C2" stroke-width="1.1"/><path d="M5 6L10 4 9 9Z" fill="#E0633F"/><circle cx="7" cy="-5.6" r=".9" fill="#2B1A12"/>',
  mussel: () => '<path d="M0 -10C8 -6 9 5 0 10C-9 5-8-6 0-10Z" fill="#3B4356" stroke="#1D2230" stroke-width="1"/><path d="M0 -6C5 -3 5 4 0 7C-5 4-5-3 0-6Z" fill="#F2A456"/>',
  squid: () => '<circle r="6.5" fill="none" stroke="#C99C93" stroke-width="5"/><circle r="6.5" fill="none" stroke="#FBEFE9" stroke-width="3.6"/>',
  // Gemüse & Pilze
  mush: () => '<path d="M-8 1A8 7.5 0 0 1 8 1Z" fill="#E6D3B8" stroke="#A88B66" stroke-width="1"/><path d="M-3 1H3V6Q0 8-3 6Z" fill="#F1E6D4" stroke="#A88B66" stroke-width="1"/><path d="M-5 1Q0 -2 5 1" stroke="#C8AE8A" stroke-width=".7" fill="none"/>',
  porcini: () => '<path d="M-9 0C-9 -10 9 -10 9 0Z" fill="#9A5F31" stroke="#6B3C19" stroke-width="1"/><path d="M-4 0H4C6 5 5 9 0 9S-6 5-4 0Z" fill="#F3E2C2" stroke="#B99566" stroke-width="1"/><path d="M-5 -4Q-2 -7 2 -6.5" stroke="#C98F5B" stroke-width="1.3" fill="none" stroke-linecap="round"/>',
  truffle: () => '<circle r="8" fill="#4A3427" stroke="#1F140E" stroke-width="1.4"/><path d="M-5 -2Q-1 1 1 -4M-3 5Q0 1 5 3M2 0Q4 -1 6 -2" stroke="#C9B399" stroke-width="1" fill="none"/>',
  tomato: () => tomato('#D93725', '#F2694D', '#FBE29C'),
  tomatoyellow: () => tomato('#E9A617', '#F9D04A', '#FFF4C0'),
  sundried: () => '<path d="M-9 -1C-8 -7 -1 -6 3 -7S11 -1 8 4 0 5-4 7-10 4-9-1Z" fill="#9E2318" stroke="#64120B" stroke-width="1"/><path d="M-6 0Q-2 -3 1 0T7 -1M-3 4Q0 2 3 3" stroke="#D2543C" stroke-width="1.2" fill="none"/>',
  pepper: (n) => `<path d="M-8 2Q0 -8 8 2" fill="none" stroke="${/rot/.test(n) ? '#D4362B' : /gelb/.test(n) ? '#EDB91F' : '#3E9B3A'}" stroke-width="3.6" stroke-linecap="round"/>`,
  pepperred: () => SHAPE.pepper('rot'),
  pepperyellow: () => SHAPE.pepper('gelb'),
  chili: () => '<circle r="3.8" fill="#F2613E" stroke="#C81F17" stroke-width="1.6"/><circle r="1.1" fill="#FCE2A0"/>',
  jalapeno: () => '<circle r="5" fill="#A9CF6B" stroke="#3F7F28" stroke-width="2.2"/><circle cx="-1.6" cy="0" r=".9" fill="#FBF6D0"/><circle cx="1.5" cy="-1.3" r=".9" fill="#FBF6D0"/><circle cx="1" cy="1.8" r=".9" fill="#FBF6D0"/>',
  onion: () => '<path d="M-7 2A7 7 0 0 1 7 2" fill="none" stroke="#9B4F8E" stroke-width="2.2"/><path d="M-4.5 2A4.5 4.5 0 0 1 4.5 2" fill="none" stroke="#C98BBE" stroke-width="1.3"/>',
  scallion: () => '<circle r="3.4" fill="#E6F2C4" stroke="#5FA035" stroke-width="1.6"/><circle r="1.2" fill="none" stroke="#8CC45A" stroke-width=".8"/>',
  garlic: () => '<path d="M-5 1C-4 -4 3 -5 5 -1S1 5-2 4-5 3-5 1Z" fill="#FBF3DF" stroke="#C9B482" stroke-width="1"/>',
  olive: (n) => `<circle r="4.2" fill="none" stroke="${/grün|gruen/.test(n) ? '#7D8B2C' : '#2B2622'}" stroke-width="2.8"/>`,
  olivegreen: () => SHAPE.olive('grün'),
  caper: () => '<circle r="2.3" fill="#6D7F2E" stroke="#4A5A1A" stroke-width=".7"/>',
  artichoke: () => '<path d="M0 -8C5 -5 6 2 0 8-6 2-5-5 0-8Z" fill="#8FA557" stroke="#5E7535" stroke-width="1"/><path d="M0 -5C2 -2 2 2 0 5M0-5C-2-2-2 2 0 5" stroke="#C8D59A" stroke-width=".8" fill="none"/>',
  zucchini: () => '<circle r="6.5" fill="#E9E3B4" stroke="#3E7A2C" stroke-width="2"/><circle r="1.6" fill="#D6CD8C"/>',
  aubergine: () => '<circle r="7.5" fill="#E7D9B0" stroke="#4B2A5C" stroke-width="2.2"/><circle cx="-2" cy="-2" r=".8" fill="#A98B58"/><circle cx="2" cy="-1" r=".8" fill="#A98B58"/><circle cx="-1" cy="2.4" r=".8" fill="#A98B58"/><circle cx="2.6" cy="2.8" r=".7" fill="#A98B58"/>',
  spinach: () => '<path d="M0 -10C8 -6 8 5 0 10C-8 5-8-6 0-10Z" fill="#2F6E2C"/><path d="M0 -9V9" stroke="#7FB06F" stroke-width="1"/>',
  rocket: () => '<path d="M0 -9L2 -6 4 -6 2 -3 5 -2 2 0 4 3 1 3 0 9-1 3-4 3-2 0-5-2-2-3-4-6-2-6Z" fill="#4C9A2E" stroke="#2F6B1A" stroke-width=".5"/>',
  radicchio: () => '<path d="M0 -10C9 -7 8 6 0 10C-8 6-9-7 0-10Z" fill="#8C2350" stroke="#5B1232" stroke-width=".8"/><path d="M0 9V-7M0 3L5 -2M0 3L-5 -2" stroke="#F6E4EA" stroke-width="1.5" fill="none"/>',
  broccoli: () => '<path d="M-2 1H2L3 8H-3Z" fill="#A9C97A" stroke="#6E9440" stroke-width=".8"/><circle cx="-4.5" cy="-1" r="4" fill="#3E8A35"/><circle cx="4.5" cy="-1" r="4" fill="#3E8A35"/><circle cy="-4.5" r="4.6" fill="#4C9C41"/>',
  asparagus: () => '<path d="M-1.8 11L-1.6 -5Q0 -12 1.6 -5L1.8 11Z" fill="#7DAE48" stroke="#4E7B26" stroke-width=".8"/><path d="M-1.6 -3L0 -6 1.6 -3M-1.7 2L0 0M1.7 6L0 4" stroke="#4E7B26" stroke-width=".9" fill="none"/>',
  corn: () => '<circle r="2.8" fill="#F6C61B" stroke="#D59F0A" stroke-width=".8"/>',
  peas: () => '<circle r="2.7" fill="#7FBF45" stroke="#4F8C22" stroke-width=".8"/>',
  beans: () => '<path d="M-5 0C-5 -5 5 -5 5 0S2 3 0 1-5 4-5 0Z" fill="#8E2B26" stroke="#5A1512" stroke-width=".8"/>',
  potato: () => '<circle r="8" fill="#F6DE8D" stroke="#B98A43" stroke-width="1.6"/><path d="M-3 -2Q0 -4 3 -2" stroke="#E3C062" stroke-width="1.2" fill="none"/>',
  pumpkin: () => '<path d="M-9 -3Q0 9 9 -3Q0 3 -9 -3Z" fill="#F08A24" stroke="#C0610E" stroke-width="1" stroke-linejoin="round"/>',
  avocado: () => '<path d="M-3 -8C3 -11 7 -2 6 3S-5 10-7 4-6-6-3-8Z" fill="#DDE58C" stroke="#4F7F2B" stroke-width="1.6"/><circle cx="-.5" cy="3" r="2.8" fill="#8A5A33"/>',
  // Obst, Nüsse, Kräuter, Ei
  pine: () => '<path d="M-6 -4.5H6L3.5 6H-3.5Z" fill="#F7D65A" stroke="#D9A622" stroke-width="1.1" stroke-linejoin="round"/><path d="M-2.4 -4L-1.4 5.6M2.4 -4L1.4 5.6" stroke="#E5B93A" stroke-width=".8"/>',
  pear: () => '<path d="M0 -9C4 -8 3 -2 5 1S5 9 0 9-7 5-5 1-4-8 0-9Z" fill="#F3EFC0" stroke="#A8B13E" stroke-width="1.4"/><ellipse cy="4" rx="1" ry="1.8" fill="#6B4726"/>',
  fig: () => '<path d="M0 -9C3 -5 8 -2 7 3S-6 10-7 3-3-5 0-9Z" fill="#F0DDC2" stroke="#5E2C57" stroke-width="1.6"/><ellipse cy="2" rx="4" ry="3.8" fill="#C4445A"/><circle cx="-1.5" cy="1" r=".6" fill="#FBE29C"/><circle cx="1.5" cy="2" r=".6" fill="#FBE29C"/><circle cy="4" r=".6" fill="#FBE29C"/>',
  cranberry: () => '<circle r="3" fill="#B0142B" stroke="#6F0A19" stroke-width=".8"/><circle cx="-.9" cy="-1" r=".8" fill="#F08A98"/>',
  walnut: () => '<path d="M0 -6C5 -7 7 -2 5 1S3 7 0 5C-3 7-6 4-5 1S-5-7 0-6Z" fill="#C08A50" stroke="#85572A" stroke-width="1"/><path d="M0 -5V5M-3 -2Q-1 0-3 2M3 -2Q1 0 3 2" stroke="#85572A" stroke-width=".9" fill="none"/>',
  pistachio: () => '<ellipse rx="3.4" ry="2.1" fill="#9BBE4C" stroke="#6A8A2A" stroke-width=".8"/><path d="M-2 -.6Q0 -1.6 2 -.6" stroke="#A8617A" stroke-width=".8" fill="none"/>',
  pinenut: () => '<path d="M0 -4C3 -1 2.6 4 0 4S-3-1 0-4Z" fill="#F7E6BC" stroke="#C9A768" stroke-width=".8"/>',
  basil: () => '<path d="M0 -11C9 -7 9 6 0 11C-9 6-9-7 0-11Z" fill="#2E8B3A"/><path d="M-3.5 -5Q-6 0-3.5 5" stroke="#5DB565" stroke-width="1.4" fill="none" stroke-linecap="round"/><path d="M0 -10V10M0 -3L4 -6M0 2L4 -1M0 5L-3 2" stroke="#1D5E26" stroke-width="1" fill="none"/>',
  oregano: () => '<path d="M0 -3.4C2.6 -2 2.6 2 0 3.4C-2.6 2-2.6-2 0-3.4Z" fill="#5E8A3A" stroke="#3E6322" stroke-width=".5"/>',
  rosemary: () => '<path d="M0 10V-10M0 7L-4 3M0 7L4 3M0 2L-4 -2M0 2L4 -2M0 -3L-3 -7M0 -3L3 -7" stroke="#3F6E45" stroke-width="1.7" fill="none" stroke-linecap="round"/>',
  egg: () => '<path d="M-22 -4C-20 -20 8 -22 18 -10S18 16 2 18-24 12-22-4Z" fill="#FFFDF5" stroke="#EDE4CE" stroke-width="1.5"/><circle cx="-1" cy="-1" r="8.5" fill="#F7B21B" stroke="#E2900A" stroke-width="1"/><circle cx="-3.5" cy="-3.5" r="2.5" fill="#FDD877"/>',
  // Sauce zum Tupfen
  pesto: () => '<path d="M-8 0C-9 -6 -1 -6 1 -8S9 -4 8 1 2 5-1 8-7 5-8 0Z" fill="#5F9130" stroke="#3F6A1A" stroke-width=".9"/><circle cx="-2" cy="-1" r="1" fill="#C9DB8A"/><circle cx="3" cy="-3" r=".9" fill="#C9DB8A"/><circle cx="1" cy="3" r=".9" fill="#2F5312"/>',
  nduja: () => '<path d="M-7 -3C-4 -8 5 -7 7 -2S3 7 -2 6-9 1-7-3Z" fill="#CF3A1E" stroke="#8F1F0C" stroke-width=".8"/><circle cx="-2" cy="-1" r="1" fill="#F79A63"/><circle cx="2.5" cy="1.5" r=".9" fill="#F79A63"/>',
};
// Fäden aus Öl & Co., quer über die Pizza
const DRIZZLE = { drizzle: '#C9A21F', chilioil: '#D8431F', honey: '#E0A42A', balsamic: '#3A1D16', bbq: '#6E2C15' };
const BASE = { sauce: 'pz-sauce', cream: 'pz-cream' };
export const COUNT = { salami: 8, salamihot: 8, salsiccia: 9, mortadella: 5, ham: 6, crudo: 5, bresaola: 5, speck: 6, chicken: 7, mince: 11, tuna: 7, salmon: 5, anchovy: 6, shrimp: 6, mussel: 5, squid: 6, mush: 8, porcini: 6, truffle: 6, olive: 10, olivegreen: 10, pepper: 9, pepperred: 9, pepperyellow: 9, chili: 9, jalapeno: 9, onion: 9, scallion: 13, rocket: 13, radicchio: 6, broccoli: 6, spinach: 7, basil: 5, oregano: 22, rosemary: 6, asparagus: 6, corn: 20, peas: 18, beans: 12, tomato: 7, tomatoyellow: 7, sundried: 6, pine: 9, garlic: 9, caper: 15, artichoke: 5, zucchini: 7, aubergine: 5, potato: 6, pumpkin: 7, avocado: 5, pear: 5, fig: 5, cranberry: 11, walnut: 7, pistachio: 13, pinenut: 13, parm: 12, gorgo: 7, feta: 8, ricotta: 7, scamorza: 6, cheese: 8, nduja: 7, pesto: 7, emoji: 6 };

const known = (k) => typeof k === 'string' && (Object.hasOwn(SHAPE, k) || Object.hasOwn(DRIZZLE, k) || Object.hasOwn(BASE, k));
// Zeichnung einer Zutat: selbst gewählt, sonst passend zum Namen (unbekannte Schlüssel aus neueren Versionen → Name)
export const drawKind = (item) => (known(item.draw) ? item.draw : kindOf(item.name));

export function shapeOf(kind, item, k) {
  if (kind === 'emoji') return `<text font-size="13" text-anchor="middle" dominant-baseline="central">${(item.icon || '🍽️').replace(/[<>&"]/g, '')}</text>`;
  if (DRIZZLE[kind]) {
    return `<path d="M-50 -20C-28 -38 -10 10 14 -14S46 -10 54 10M-46 28C-20 10 0 46 28 24" stroke="${DRIZZLE[kind]}" stroke-width="2.4" fill="none" stroke-linecap="round" opacity=".8"/>`;
  }
  return SHAPE[kind]((item.name || '').toLowerCase(), k);
}
export const baseOf = (kind) => BASE[kind] || null;
export const isDrizzle = (kind) => Object.hasOwn(DRIZZLE, kind);

// ---------- Symbol für Kacheln, Listen und Auswahl ----------
const HALF = { burrata: 21.5, egg: 24, crudo: 15, cheese: 15, speck: 13.5, mortadella: 13, anchovy: 13, salmon: 13, bresaola: 13, scamorza: 13, shrimp: 12, parm: 9, chili: 9, oregano: 9, peas: 8.5, corn: 8.5, caper: 7.5, cranberry: 9, pistachio: 9, pinenut: 9, scallion: 9.5, beans: 10, garlic: 9.5, olive: 11, olivegreen: 11, jalapeno: 11, mince: 9 };
// Kleine Zutaten als Häufchen zeigen – ein einzelnes Maiskorn erkennt niemand
const PILE = { corn: 3.1, peas: 3, caper: 2.7, cranberry: 3.3, oregano: 3.4, pistachio: 3.4, pinenut: 3.2, scallion: 3.8, chili: 4, beans: 4.6, garlic: 4.4, parm: 4, olive: 5, olivegreen: 5, jalapeno: 5.2 };
export function drawingSVG(kind, name = '') {
  const svg = document.createElementNS(NS, 'svg');
  const item = { name };
  let half = HALF[kind] || 11.5;
  let html;
  if (BASE[kind]) {
    half = 12;
    const [a, b, c] = kind === 'sauce' ? ['#D53A22', '#A5230F', '#F47A55'] : ['#FFF7E4', '#D9C79B', '#fff'];
    html = `<path d="M-10 1C-11 -7 -4 -10 1 -9S11 -6 10 1 5 9-1 9-9 7-10 1Z" fill="${a}" stroke="${b}" stroke-width="1.2"/><path d="M-6 1C-6 -4 2 -6 4 -2S-1 5-3 2" stroke="${c}" stroke-width="1.6" fill="none" stroke-linecap="round"/>`;
  } else if (DRIZZLE[kind]) {
    half = 12;
    html = `<path d="M0 -10C5 -3 7 0 7 3.5A7 7 0 0 1-7 3.5C-7 0-5-3 0-10Z" fill="${DRIZZLE[kind]}" stroke="#0003" stroke-width="1"/><path d="M-3.6 4A3.8 3.8 0 0 0-.6 7.2" stroke="#fff9" stroke-width="1.5" fill="none" stroke-linecap="round"/>`;
  } else if (PILE[kind]) {
    const d = PILE[kind];
    html = [[-d, d * 0.7], [d, d * 0.7], [0, -d * 0.95]].map(([x, y], i) => `<g transform="translate(${x} ${y}) rotate(${i * 50 - 40})">${shapeOf(kind, item, i)}</g>`).join('');
  } else html = shapeOf(kind, item, 0);
  svg.setAttribute('viewBox', `${-half} ${-half} ${half * 2} ${half * 2}`);
  svg.setAttribute('class', 'draw-ico');
  svg.setAttribute('aria-hidden', 'true');
  svg.innerHTML = html;
  return svg;
}
// Gewählte Zeichnung, sonst Emoji, sonst Ersatztext
export const symbol = (item, fallback = '•') => (known(item.draw) ? drawingSVG(item.draw, item.name) : item.icon || fallback);

// ---------- Auswahl beim Anlegen (Name, Kategorie und kalt/warm werden bei neuen Zutaten mit übernommen) ----------
// [Schlüssel, Name, 'c' = kommt meist nach dem Backen]
export const DRAWINGS = [
  ['Saucen & Käse', 'veg', [
    ['sauce', 'Tomatensauce'], ['cream', 'Crème fraîche'], ['cheese', 'Mozzarella'], ['burrata', 'Burrata', 'c'], ['parm', 'Parmesan'], ['gorgo', 'Gorgonzola'],
    ['scamorza', 'Scamorza'], ['ricotta', 'Ricotta'], ['feta', 'Feta'], ['pesto', 'Pesto', 'c']]],
  ['Wurst & Fleisch', 'meat', [
    ['salami', 'Salami'], ['salamihot', 'Schiacciata piccante'], ['nduja', "'Nduja"], ['salsiccia', 'Salsiccia'], ['ham', 'Kochschinken'], ['crudo', 'Prosciutto crudo', 'c'],
    ['mortadella', 'Mortadella', 'c'], ['speck', 'Speck'], ['bresaola', 'Bresaola', 'c'], ['chicken', 'Hähnchen'], ['mince', 'Hackfleisch']]],
  ['Fisch & Meeresfrüchte', 'meat', [
    ['tuna', 'Thunfisch'], ['anchovy', 'Sardellen'], ['salmon', 'Räucherlachs', 'c'], ['shrimp', 'Garnelen'], ['mussel', 'Muscheln'], ['squid', 'Calamari']]],
  ['Gemüse & Pilze', 'veg', [
    ['tomato', 'Kirschtomaten'], ['tomatoyellow', 'Gelbe Tomaten'], ['sundried', 'Getrocknete Tomaten'], ['mush', 'Champignons'], ['porcini', 'Steinpilze'], ['truffle', 'Trüffel', 'c'],
    ['pepper', 'Paprika'], ['pepperred', 'Rote Paprika'], ['pepperyellow', 'Gelbe Paprika'], ['chili', 'Peperoncini'], ['jalapeno', 'Jalapeños'],
    ['onion', 'Rote Zwiebeln'], ['scallion', 'Frühlingszwiebeln'], ['garlic', 'Knoblauch'], ['olive', 'Schwarze Oliven'], ['olivegreen', 'Grüne Oliven'], ['caper', 'Kapern'],
    ['artichoke', 'Artischocken'], ['zucchini', 'Zucchini'], ['aubergine', 'Aubergine'], ['spinach', 'Spinat'], ['rocket', 'Rucola', 'c'], ['radicchio', 'Radicchio'],
    ['broccoli', 'Brokkoli'], ['asparagus', 'Spargel'], ['corn', 'Mais'], ['peas', 'Erbsen'], ['beans', 'Bohnen'], ['potato', 'Kartoffeln'], ['pumpkin', 'Kürbis'], ['avocado', 'Avocado', 'c']]],
  ['Kräuter, Obst & Extras', 'veg', [
    ['basil', 'Basilikum'], ['oregano', 'Oregano'], ['rosemary', 'Rosmarin'], ['egg', 'Ei'], ['pine', 'Ananas'], ['pear', 'Birne'], ['fig', 'Feigen'], ['cranberry', 'Preiselbeeren', 'c'],
    ['walnut', 'Walnüsse'], ['pistachio', 'Pistazien', 'c'], ['pinenut', 'Pinienkerne'], ['drizzle', 'Olivenöl', 'c'], ['chilioil', 'Chiliöl', 'c'],
    ['honey', 'Honig', 'c'], ['balsamic', 'Balsamico', 'c'], ['bbq', 'BBQ-Sauce']]],
];
