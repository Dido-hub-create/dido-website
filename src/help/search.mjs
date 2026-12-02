function normalizeSearch(value) {
  return value.normalize("NFC").toLocaleLowerCase("bg").replaceAll("ѝ", "и")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const aliases = [
  ["линк", "линкът", "връзка", "връзката", "връзки", "адрес", "адреса", "url", "link", "верижка", "верига"],
  ["снимка", "снимката", "снимки", "изображение", "изображения", "фото"],
  ["документ", "документа", "документът", "документи", "документите", "файл", "файла", "файлът", "файлове", "файловете"],
  ["прикача", "прикачвам", "прикачване", "прикачен", "прикачени", "прикачи"],
  ["кача", "качи", "качва", "качване", "качен", "upload"],
  ["публикация", "публикацията", "публикации", "статия", "статията", "статии", "пост"],
  ["вмъкна", "вмъквам", "вмъкване", "вмъкни", "сложа", "поставя", "поставяне"],
  ["добавя", "добавям", "добавяне", "добави", "създам", "създаване", "създай", "нов"],
  ["сменя", "смени", "смяна", "редактирам", "редактирай", "редакция", "редактиране",
    "променя", "промени", "промяната", "промените", "промяна", "обновя", "обнови", "обновяване", "обновявам", "обновява", "обновен", "обновена"],
  ["вход", "вляза", "влез", "влизане", "login"],
  ["избор", "избера", "избери", "избирам", "избиране"],
  ["водеща", "водещата", "водещ", "водещо"],
  ["лого", "логото", "логата"],
  ["портрет", "портрета"],
  ["личен", "лични", "личния", "личните"],
  ["рекорд", "рекорди", "рекорда", "рекордите"],
  ["изрязване", "изрежа", "изрежи", "премахна", "премахни", "премахване", "махна", "отрежа", "скрия"],
  ["начало", "началото", "начален"],
  ["надпис", "надписа", "надписи", "етикет", "етикета"],
  ["маршрут", "маршрута", "маршрути", "трасе", "трасето", "трасета"],
  ["пусна", "публикувам", "публикуване", "публикувай", "публикувана", "публикувано"],
  ["запазя", "запази", "запиша", "запис", "запазване", "save"],
  ["работи", "работят", "зарежда", "зареди", "отваря", "отвори", "отворя", "отваряне"],
  ["виждам", "вижда", "виждат", "показва", "показват"],
  ["invalid", "невалиден", "невалидна", "невалидно"],
];
const equivalent = new Map(aliases.flatMap(group => group.map(word => [normalizeSearch(word), normalizeSearch(group[0])])));
const weights = [36, 20, 10, 4];
const relatedActions = new Map([["добавя", ["прикача", "вмъкна"]]]);
const stop = new Set("как какво къде откъде защо кога да се си ми му я го не ли на в във по за към от със с и или до при след когато ако аз мога може имам трябва ще а е са това тази този един искам правя направя".split(" ").map(normalizeSearch));

function words(value) {
  return normalizeSearch(value).split(" ").filter(word => word.length > 1 && !stop.has(word))
    .map(word => equivalent.get(word) ?? word);
}

/** @param {{id:string,title:string,section:string,summary:string,keywords:string}[]} entries */
export function prepareHelpSearch(entries) {
  return entries.map(entry => ({
    ...entry,
    fields: [entry.title, entry.keywords, entry.summary, entry.section].map(field => [...new Set(words(field))]),
    phrase: words(entry.title).join(" "),
  }));
}

/** @param {ReturnType<typeof prepareHelpSearch>} index @param {string} query */
export function searchHelp(index, query, limit = 8) {
  const tokens = [...new Set(words(query.slice(0, 160)))].slice(0, 12);
  if (!tokens.length) return [];

  return index.flatMap(entry => {
    const scores = tokens.map(token => {
      return Math.max(...entry.fields.map((field, position) => {
        if (field.includes(token)) return weights[position];
        const related = relatedActions.get(token);
        if (related?.some(word => field.includes(word))) return weights[position] / 2;
        return token.length >= 4 && field.some(value => value.startsWith(token))
          ? weights[position] / 2 : 0;
      }));
    });
    const matches = scores.filter(Boolean).length;
    // A longer question can contain conversational words absent from the topic index.
    const minimum = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.6);
    if (matches < minimum) return [];
    const phraseBonus = entry.phrase.includes(tokens.join(" ")) ? 12 : 0;
    const score = matches * 20 + scores.reduce((sum, value) => sum + value, 0) + phraseBonus;
    return [{ entry, score }];
  }).sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, "bg"))
    .slice(0, limit).map(({ entry }) => entry);
}

// The search index also groups loosely related verbs. Only unambiguous groups
// are suitable for highlighting text as an equivalent of the query.
const highlightAliases = new Set([
  "линк", "снимка", "документ", "прикача", "кача", "публикация", "вмъкна",
  "вход", "избор", "водеща", "лого", "портрет", "личен", "рекорд",
  "надпис", "маршрут", "запазя", "изрязване", "сменя", "пусна", "invalid",
]);

// Carefully curated shared roots, not arbitrary truncation of the query.
// This links inflected forms such as публикация/публикуване and редакция/редактиране.
const highlightStems = ["публик", "редакт"];

/** @param {string} query */
export function createHelpHighlighter(query) {
  const phrase = query.slice(0, 160).trim();
  const exactWords = new Set(normalizeSearch(phrase).split(" ").filter(word => word.length > 1 && !stop.has(word)));
  const groups = new Set(Array.from(exactWords, word => equivalent.get(word)));
  const requestedStems = highlightStems.filter(stem => [...exactWords].some(word => word.startsWith(stem)));
  /** @param {string} text */
  const tokenize = text => Array.from(text.matchAll(/[\p{L}\p{N}][\p{L}\p{N}\p{M}]*/gu));
  const phraseTokens = tokenize(phrase);
  const phraseLength = phraseTokens.length;
  const lastPhraseToken = phraseTokens.at(-1);
  const literalPhrase = lastPhraseToken
    ? phrase.slice(phraseTokens[0].index, lastPhraseToken.index + lastPhraseToken[0].length)
    : "";
  /** @param {string} text */
  const literal = text => text.normalize("NFC").toLocaleLowerCase("bg").replace(/\s+/gu, " ");

  /** @param {string} text */
  function rangesForText(text) {
    if (!exactWords.size) return [];
    const tokens = tokenize(text);
    const ranges = [];
    for (let position = 0; position < tokens.length; position++) {
      const match = tokens[position];
      const start = match.index;
      const end = start + match[0].length;
      const last = tokens[position + phraseLength - 1];
      if (phraseLength > 1 && last) {
        const phraseEnd = last.index + last[0].length;
        if (literal(text.slice(start, phraseEnd)) === literal(literalPhrase)) {
          ranges.push({ start, end: phraseEnd });
          position += phraseLength - 1;
          continue;
        }
      }
      const word = normalizeSearch(match[0]);
      const group = equivalent.get(word);
      if (exactWords.has(word) || requestedStems.some(stem => word.startsWith(stem)) ||
          (highlightAliases.has(group) && groups.has(group))) {
        ranges.push({ start, end });
      }
    }
    return ranges;
  }
  return rangesForText;
}
