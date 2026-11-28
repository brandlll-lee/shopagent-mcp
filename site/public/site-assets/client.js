import { copyText, searchEntries } from "./interactions.js";

const zh = document.body.dataset.locale === "zh-cn";
const search = document.getElementById("search-dialog");
const input = document.getElementById("search-input");
const results = document.getElementById("search-results");
let index = [];
async function openSearch() {
  if (!index.length)
    try {
      index = await (await fetch("/site-assets/search.json")).json();
    } catch {
      results.textContent = zh ? "无法加载搜索。" : "Search could not load.";
    }
  input.value = "";
  renderSearch();
  search.showModal();
  input.focus();
}
function renderSearch() {
  results.replaceChildren();
  const entries = searchEntries(
    index,
    input.value,
    document.body.dataset.locale,
  );
  if (!entries.length) {
    results.textContent = zh
      ? "没有匹配结果。请更换关键词。"
      : "No results. Try another term.";
    return;
  }
  for (const item of entries) {
    const a = document.createElement("a");
    a.className = "search-result";
    a.href = item.url;
    const strong = document.createElement("strong");
    strong.textContent = item.title;
    const p = document.createElement("p");
    p.textContent = item.excerpt;
    a.append(strong, p);
    results.append(a);
  }
}
for (const button of document.querySelectorAll(".theme-toggle"))
  button.onclick = () => {
    const theme =
      document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = theme;
    try {
      localStorage.setItem("shopagent-theme", theme);
    } catch {}
  };
for (const button of document.querySelectorAll(".lang-toggle"))
  button.onclick = async () => {
    const next = document.body.dataset.alternate;
    let hash = location.hash;
    if (hash) {
      try {
        const doc = new DOMParser().parseFromString(
          await (await fetch(next)).text(),
          "text/html",
        );
        if (!doc.getElementById(decodeURIComponent(hash.slice(1)))) hash = "";
      } catch {
        hash = "";
      }
    }
    location.assign(next + hash);
  };
for (const button of document.querySelectorAll(".docs-search"))
  button.onclick = openSearch;
input.oninput = renderSearch;
document.querySelector(".close-search").onclick = () => search.close();
search.onkeydown = (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    search.close();
    document.querySelector(".docs-search")?.focus();
    return;
  }
  const links = [...results.querySelectorAll("a")];
  const pos = links.indexOf(document.activeElement);
  if (["ArrowDown", "ArrowUp"].includes(event.key) && links.length) {
    event.preventDefault();
    links[
      (pos + (event.key === "ArrowDown" ? 1 : -1) + links.length) % links.length
    ].focus();
  }
  if (event.key === "Enter" && document.activeElement === input) {
    event.preventDefault();
    links[0]?.click();
  }
};
document.addEventListener("keydown", (event) => {
  if (
    (event.key === "/" ||
      ((event.metaKey || event.ctrlKey) && event.key === "k")) &&
    !["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)
  ) {
    event.preventDefault();
    if (!search.open) openSearch();
  }
});
const menu = document.getElementById("mobile-dialog");
for (const button of document.querySelectorAll(".menu-toggle"))
  button.onclick = () => {
    button.focus();
    menu.showModal();
  };
document.querySelector(".close-menu").onclick = () => menu.close();
for (const input of document.querySelectorAll(".nav-filter"))
  input.oninput = () => {
    const scope = input.closest("aside,dialog");
    for (const a of scope.querySelectorAll("nav a"))
      a.hidden = !a.textContent
        .toLowerCase()
        .includes(input.value.toLowerCase());
    for (const group of scope.querySelectorAll(".sidebar-group"))
      group.hidden = [...group.querySelectorAll("a")].every((a) => a.hidden);
  };
async function copy(text, button) {
  const label = button.innerHTML;
  try {
    await copyText(text, navigator.clipboard);
    button.textContent = zh ? "已复制" : "Copied";
    setTimeout(() => (button.innerHTML = label), 1500);
  } catch {
    const selection = getSelection();
    const range = document.createRange();
    const node =
      document.getElementById(button.dataset.copy) ||
      document.querySelector("article");
    if (node) {
      range.selectNodeContents(node);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    button.textContent = zh ? "已选中" : "Selected";
    button.title = zh ? "按 Ctrl+C 复制" : "Press Ctrl+C to copy";
  }
}
for (const pre of document.querySelectorAll("article pre")) {
  const button = document.createElement("button");
  button.className = "code-copy";
  button.textContent = zh ? "复制" : "Copy";
  button.setAttribute("aria-label", zh ? "复制代码" : "Copy code");
  button.onclick = () => copy(pre.querySelector("code").textContent, button);
  pre.append(button);
}
for (const button of document.querySelectorAll("[data-copy]"))
  button.onclick = () =>
    copy(document.getElementById(button.dataset.copy).textContent, button);
for (const button of document.querySelectorAll("[data-copy-page]"))
  button.onclick = () =>
    copy(
      JSON.parse(document.getElementById("page-markdown").textContent),
      button,
    );
for (const group of document.querySelectorAll("[data-tabset]")) {
  const tabs = [...group.querySelectorAll("[role=tab]")];
  for (const [i, tab] of tabs.entries()) {
    tab.onclick = () => {
      for (const [j, item] of tabs.entries()) {
        item.setAttribute("aria-selected", String(i === j));
        item.tabIndex = i === j ? 0 : -1;
      }
      for (const [j, panel] of [
        ...group.querySelectorAll("[role=tabpanel]"),
      ].entries())
        panel.hidden = i !== j;
      group.querySelector("[data-copy]").dataset.copy =
        `${group.dataset.tabset}-code-${i}`;
    };
    tab.onkeydown = (e) => {
      if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
        e.preventDefault();
        const n =
          e.key === "Home"
            ? 0
            : e.key === "End"
              ? tabs.length - 1
              : (i + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) %
                tabs.length;
        tabs[n].focus();
        tabs[n].click();
      }
    };
  }
}
for (const heading of document.querySelectorAll(
  "article h2[id],article h3[id]",
)) {
  const a = document.createElement("a");
  a.href = `#${heading.id}`;
  a.className = "heading-anchor";
  a.textContent = "#";
  a.setAttribute("aria-label", zh ? "本节链接" : "Link to section");
  heading.append(a);
}
