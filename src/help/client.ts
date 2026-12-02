import { createHelpHighlighter, prepareHelpSearch, searchHelp } from "./search.mjs";

const form = document.querySelector<HTMLFormElement>("#help-search")!;
const input = document.querySelector<HTMLInputElement>("#help-query")!;
const results = document.querySelector<HTMLElement>("#help-results")!;
const list = document.querySelector<HTMLUListElement>("#help-result-list")!;
const status = document.querySelector<HTMLElement>("#help-search-status")!;
const index = prepareHelpSearch(JSON.parse(document.querySelector("#help-index")!.textContent ?? "[]"));

const instructionMarks = new Set<HTMLElement>();
const highlightedInstructions = new Set<HTMLDetailsElement>();
let matchedIds = new Set<string>();
let findRanges = createHelpHighlighter("");

function markText(node: Text, marks?: Set<HTMLElement>) {
  const text = node.data;
  const ranges = findRanges(text);
  if (!ranges.length) return;
  const replacement = document.createDocumentFragment();
  let end = 0;
  for (const range of ranges) {
    replacement.append(text.slice(end, range.start));
    const mark = document.createElement("mark");
    mark.textContent = text.slice(range.start, range.end);
    replacement.append(mark);
    marks?.add(mark);
    end = range.end;
  }
  replacement.append(text.slice(end));
  node.replaceWith(replacement);
}

function clearInstructionMarks() {
  const parents = new Set<Node>();
  for (const mark of instructionMarks) {
    if (mark.parentNode) parents.add(mark.parentNode);
    mark.replaceWith(document.createTextNode(mark.textContent ?? ""));
  }
  for (const parent of parents) parent.normalize();
  instructionMarks.clear();
  highlightedInstructions.clear();
  matchedIds.clear();
}

function highlightInstruction(instruction: HTMLDetailsElement) {
  if (!instruction.open || !matchedIds.has(instruction.id) || highlightedInstructions.has(instruction)) return;
  highlightedInstructions.add(instruction);
  const walker = document.createTreeWalker(instruction, NodeFilter.SHOW_TEXT, {
    acceptNode: node => node.parentElement?.closest(".copy, .instruction-nav")
      ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  });
  const nodes: Text[] = [];
  while (walker.nextNode()) nodes.push(walker.currentNode as Text);
  for (const node of nodes) markText(node, instructionMarks);
}

function updateResults() {
  clearInstructionMarks();
  const query = input.value.trim();
  const relatedRemoval = query.normalize("NFC").toLocaleLowerCase("bg") === "изтриване";
  // Mark the related operation, not a purported irreversible deletion.
  findRanges = createHelpHighlighter(relatedRemoval ? "премахване" : query);
  list.replaceChildren();
  const matches = query ? searchHelp(index, query) : [];
  matchedIds = new Set(matches.map(match => match.id));
  results.hidden = !matches.length;
  status.textContent = !query ? "" : relatedRemoval && matches.length
    ? "Свързани инструкции за премахване на елемент от публикация или списък. Важно: това не означава окончателно изтриване на файла от сайта или GitHub."
    : matches.length
    ? (matches.length === 1 ? "1 намерена инструкция" : `${matches.length} намерени инструкции`)
    : "Няма намерени инструкции. Опитай с друга дума или избери категория.";

  for (const match of matches) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const title = document.createElement("strong");
    const section = document.createElement("span");
    const summary = document.createElement("span");
    link.href = "#" + match.id;
    const titleText = document.createTextNode(match.title);
    title.append(titleText);
    markText(titleText);
    section.className = "result-section";
    section.textContent = match.section;
    const summaryText = document.createTextNode(match.summary);
    summary.append(summaryText);
    markText(summaryText);
    link.append(section, title, summary);
    item.append(link);
    list.append(item);
  }
  for (const instruction of instructions) highlightInstruction(instruction);
}

const instructions = document.querySelectorAll<HTMLDetailsElement>(".instruction");
for (const instruction of instructions) {
  instruction.addEventListener("toggle", () => highlightInstruction(instruction));
}
for (const link of document.querySelectorAll<HTMLElement>(".back-to-search")) link.hidden = false;
form.hidden = false;
let searchTimer: number;
input.addEventListener("input", () => {
  window.clearTimeout(searchTimer);
  clearInstructionMarks();
  list.replaceChildren();
  results.hidden = true;
  status.textContent = "";
  searchTimer = window.setTimeout(updateResults, 160);
});
form.addEventListener("submit", event => {
  event.preventDefault();
  window.clearTimeout(searchTimer);
  updateResults();
  list.querySelector("a")?.focus();
});

function followFragment(focus: boolean) {
  const id = location.hash.slice(1);
  if (id === input.id) {
    if (focus) input.focus({ preventScroll: true });
    form.scrollIntoView();
    return;
  }
  const target = document.getElementById(id);
  if (!target || (!target.matches(".instruction, .guide-section") && id !== "help-top" && id !== "help-categories")) return;
  let control: HTMLElement | null = target;
  if (target instanceof HTMLDetailsElement) {
    target.open = true;
    highlightInstruction(target);
    control = target.querySelector("summary");
  } else if (id === "help-top") {
    control = target.querySelector(".brand");
  }
  if (focus) control?.focus({ preventScroll: true });
  target.scrollIntoView();
}

document.addEventListener("click", event => {
  if (!(event.target instanceof Element) || event.defaultPrevented || event.button !== 0 ||
    event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest<HTMLAnchorElement>('a[href^="#"]');
  if (link && link.hash === location.hash) followFragment(true);
});
window.addEventListener("hashchange", () => followFragment(true));
if (location.hash) followFragment(false);

const copyStatus = document.querySelector<HTMLElement>("#help-copy-status")!;
let copyTimer: number;
for (const button of document.querySelectorAll<HTMLButtonElement>(".copy-button")) {
  button.hidden = false;
  button.addEventListener("click", async () => {
    const value = button.parentElement?.querySelector("code");
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value.textContent ?? "");
      copyStatus.textContent = "Копирано.";
    } catch {
      const selection = window.getSelection();
      const range = document.createRange();
      range.selectNodeContents(value);
      selection?.removeAllRanges();
      selection?.addRange(range);
      copyStatus.textContent = "Маркирахме текста. Използвай командата за копиране на устройството.";
    }
    window.clearTimeout(copyTimer);
    copyTimer = window.setTimeout(() => { copyStatus.textContent = ""; }, 6000);
  });
}
