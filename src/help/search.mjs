function normalizeSearch(value) {
  return value.normalize("NFC").toLocaleLowerCase("bg").replaceAll("ѝ", "и")
    .replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

const aliases = [
  ["линк", "връзка", "връзки", "адрес", "адреса", "url", "link", "верижка", "верига"],
  ["снимка", "снимката", "снимки", "изображение", "изображения", "фото"],
  ["документ", "документа", "документи", "файл", "файла", "файлове"],
  ["прикача", "прикачвам", "прикачване", "прикачен", "прикачени", "прикачи"],
  ["кача", "качи", "качва", "качване", "качен", "upload"],
  ["публикация", "публикацията", "публикации", "статия", "статията", "статии", "пост"],
  ["вмъкна", "вмъквам", "вмъкване", "вмъкни", "сложа", "поставя", "поставяне"],
  ["добавя", "добавям", "добавяне", "добави", "създам", "създаване", "създай", "нов"],
  ["сменя", "смени", "смяна", "редактирам", "редактирай", "редакция", "редактиране",
    "променя", "промени", "промяната", "промените", "промяна", "обновя", "обнови"],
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
