import { prepareHelpSearch, searchHelp } from "./search.mjs";

const form = document.querySelector<HTMLFormElement>("#help-search")!;
const input = document.querySelector<HTMLInputElement>("#help-query")!;
const results = document.querySelector<HTMLElement>("#help-results")!;
const list = document.querySelector<HTMLUListElement>("#help-result-list")!;
const status = document.querySelector<HTMLElement>("#help-search-status")!;
const index = prepareHelpSearch(JSON.parse(document.querySelector("#help-index")!.textContent ?? "[]"));

function updateResults() {
  const query = input.value.trim();
  list.replaceChildren();
  const matches = query ? searchHelp(index, query) : [];
  results.hidden = !matches.length;
  status.textContent = !query ? "" : matches.length
    ? (matches.length === 1 ? "1 намерена инструкция" : `${matches.length} намерени инструкции`)
    : "Няма намерени инструкции. Опитай с друга дума или избери категория.";

  for (const match of matches) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    const title = document.createElement("strong");
    const section = document.createElement("span");
    const summary = document.createElement("span");
    link.href = "#" + match.id;
    title.textContent = match.title;
    section.className = "result-section";
    section.textContent = match.section;
    summary.textContent = match.summary;
    link.append(section, title, summary);
    item.append(link);
    list.append(item);
  }
}

form.hidden = false;
let searchTimer: number;
input.addEventListener("input", () => {
  window.clearTimeout(searchTimer);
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
  const target = document.getElementById(id);
  if (!target || (!target.matches(".instruction, .guide-section") && id !== "help-top" && id !== "help-categories")) return;
  let control: HTMLElement | null = target;
  if (target instanceof HTMLDetailsElement) {
    target.open = true;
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
