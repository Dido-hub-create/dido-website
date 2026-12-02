function normalizeSearch(value) {
  return value.normalize("NFC").toLocaleLowerCase("bg").replaceAll("ѝ", "и")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

// Explicit word families keep spelling and grammatical forms independent of meaning.
const forms = [
  ["линк", "линкът", "линкове", "линковете"],
  ["връзка", "връзката", "връзки", "връзките"],
  ["адрес", "адреса", "адресът", "адреси", "адресите"],
  ["снимка", "снимката", "снимки", "снимките"],
  ["изображение", "изображението", "изображения", "изображенията"],
  ["документ", "документа", "документът", "документи", "документите"],
  ["текст", "текста", "текстът", "текстове", "текстовете"],
  ["неуспешна", "неуспешен", "неуспешно", "неуспешни"],
  ["файл", "файла", "файлът", "файлове", "файловете"],
  ["прикача", "прикачвам", "прикачване", "прикачи", "прикачен", "прикачена", "прикачени", "прикаченият", "прикачването"],
  ["кача", "качи", "качва", "качвам", "качване", "качването", "качен", "качена", "качени"],
  ["публикация", "публикацията", "публикации", "публикациите"],
  ["статия", "статията", "статии", "статиите"],
  ["вмъкна", "вмъквам", "вмъкване", "вмъкни", "вмъкването"],
  ["поставя", "постави", "поставям", "поставяне"],
  ["добавя", "добавям", "добавяне", "добави", "добавянето"],
  ["създам", "създаване", "създай", "създавам"],
  ["нов", "нова", "ново", "нови"],
  ["смяна", "сменя", "смени", "сменям", "смяната", "сменен", "сменена"],
  ["редактиране", "редактирам", "редактирай", "редактира", "редакцията", "редакция", "редактирана"],
  ["промяна", "променя", "променям", "промени", "промяната", "промените"],
  ["обновяване", "обновя", "обнови", "обновявам", "обновява", "обновяването", "обновен", "обновена", "обновено", "обновени"],
  ["вход", "вляза", "влез", "влизане"],
  ["избор", "избера", "избери", "избирам", "избиране", "избираш", "избрани"],
  ["водеща", "водещата", "водещ", "водещо"],
  ["лого", "логото", "логата"],
  ["портрет", "портрета"],
  ["личен", "лични", "личния", "личните"],
  ["рекорд", "рекорди", "рекорда", "рекордите"],
  ["изрязване", "изрежа", "изрежи", "изрязвам", "изрязваш", "изрязването", "изрязан", "изрязано", "изрязаното"],
  ["отрязване", "отрежа", "отрежи", "отрязвам"],
  ["кадриране", "кадрирам", "кадрирай", "кадрирането"],
  ["премахване", "премахна", "премахни", "премахвам", "премахването", "премахнат", "премахната"],
  ["махане", "махна", "махни", "махам", "махането"],
  ["изтриване", "изтрий", "изтрия", "изтривам", "изтрива", "изтриването", "изтрит", "изтрита", "изтрито", "изтрити", "изтритата"],
  ["начало", "началото", "начален"],
  ["редактор", "редактори", "редакторите", "редактора"],
  ["маркиран", "маркиране", "маркирания", "маркира", "маркирай", "маркирана"],
  ["надпис", "надписа", "надписи", "надписът", "надписите"],
  ["маршрут", "маршрута", "маршрути", "маршрутите", "маршрутът"],
  ["трасе", "трасето", "трасета", "трасетата"],
  ["публикуване", "публикувам", "публикува", "публикувай", "публикувана", "публикувано", "публикувани", "публикуването", "публикуван", "публикувал"],
  ["запазя", "запази", "запазвам", "запазване", "запазих"],
  ["запиша", "запиши", "записване"],
  ["работи", "работят"],
  ["отваря", "отвори", "отворя", "отваряне"],
  ["зарежда", "зареди", "зареждане"],
  ["виждам", "вижда", "виждат"],
  ["показва", "показват", "показване", "покаже", "покажи"],
  ["невалиден", "невалидна", "невалидно"],
];
const formOf = new Map(forms.flatMap(([base, ...variants]) => variants.map(word => [word, base])));

// These equivalents are safe in the guide's vocabulary. Broader alternatives
// below can help rank an instruction, but do not color its displayed words.
const synonyms = [
  ["връзка", "линк", "link", "верижка", "верига"],
  ["адрес", "url"],
  ["поставя", "сложа"],
  ["снимка", "изображение", "фото"],
  ["кача", "upload"],
  ["публикация", "статия", "пост"],
  ["вход", "login"],
  ["изрязване", "отрязване"],
  ["премахване", "махане"],
  ["маршрут", "трасе"],
  ["запазя", "запиша", "save"],
  ["invalid", "невалиден"],
];
const synonymOf = new Map(synonyms.flatMap(([base, ...alternatives]) =>
  alternatives.map(word => [word, base])));
const weights = [36, 20, 10, 4];
// Mentioning an operation in a summary does not make it the topic of the guide.
const destructiveActions = new Set(["изрязване", "премахване", "изтриване"]);
const relatedActions = new Map([
  ["добавя", ["прикача", "вмъкна"]],
  ["вмъкна", ["поставя"]],
]);
const stop = new Set("как какво къде откъде защо кога да се си ми му я го не ли на в във по за към от със с и или до при след когато ако аз мога може имам трябва ще а е са това тази този един искам правя направя".split(" ").map(normalizeSearch));

function canonical(word) {
  const base = formOf.get(word) ?? word;
  return synonymOf.get(base) ?? base;
}

function words(value) {
  return normalizeSearch(value).split(" ").filter(word => word.length > 1 && !stop.has(word))
    .map(canonical);
}

function searchConcepts(value) {
  const tokens = words(value);
  // Cloudflare's failed deployment and trimming the ends of a route are
  // contextual meanings, not general equivalences between their actions.
  if (tokens.includes("cloudflare") && tokens.includes("неуспешна")) {
    return tokens.map(token => token === "публикация" ? "публикуване" : token);
  }
  if (tokens.includes("маршрут") && (tokens.includes("начало") || tokens.includes("край"))) {
    return tokens.map(token => token === "премахване" ? "изрязване" : token);
  }
  return tokens;
}

/** @param {{id:string,title:string,section:string,summary:string,keywords:string}[]} entries */
export function prepareHelpSearch(entries) {
  return entries.map(entry => ({
    ...entry,
    fields: [entry.title, entry.keywords, entry.summary, entry.section]
      .map(field => new Set(searchConcepts(field))),
    phrase: " " + searchConcepts(entry.title).join(" ") + " ",
  }));
}

/** @param {ReturnType<typeof prepareHelpSearch>} index @param {string} query */
export function searchHelp(index, query, limit = 8) {
  const concepts = [...new Set(searchConcepts(query.slice(0, 160)))].slice(0, 12);
  if (!concepts.length) return [];
  // Only the unqualified word "изтриване" may show related removal instructions.
  // Never confuse deleting a file with removing its reference from a post.
  if (normalizeSearch(query) === "изтриване") {
    return searchHelp(index, "премахване", limit);
  }
  const asksHow = /^как да /u.test(normalizeSearch(query));
  return index.flatMap(entry => {
    const scores = concepts.map(token => {
      return Math.max(...entry.fields.map((field, position) => {
        if (position > 1 && destructiveActions.has(token)) return 0;
        if (field.has(token)) return weights[position];
        const related = concepts.length > 1 && relatedActions.get(token);
        return related && related.some(word => field.has(word)) ? weights[position] / 2 : 0;
      }));
    });
    if (scores.some(score => !score)) return [];
    const diagnostic = entry.section === "Чести проблеми и решения";
    const titleMatch = entry.phrase.includes(" " + concepts.join(" ") + " ");
    const phraseBonus = titleMatch && !(asksHow && diagnostic) ? 12 : 0;
    const procedureBonus = asksHow && !diagnostic ? 20 : 0;
    const score = scores.reduce((sum, value) => sum + value, 0) + phraseBonus + procedureBonus;
    return [{ entry, score }];
  }).sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title, "bg"))
    .slice(0, limit).map(({ entry }) => entry);
}

/** @param {string} query */
export function createHelpHighlighter(query) {
  const phrase = query.slice(0, 160).trim();
  const queryWords = new Set(words(phrase));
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
    if (!queryWords.size) return [];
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
      if (queryWords.has(canonical(normalizeSearch(match[0])))) {
        ranges.push({ start, end });
      }
    }
    return ranges;
  }
  return rangesForText;
}
