const $ = (id) => document.getElementById(id);
const icons = {
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1"/>',
  moon: '<path d="M21 13A9 9 0 1 1 11 3a8 8 0 0 0 10 10Z"/>',
  save: '<path d="M6 4q0-1 1-1h10q1 0 1 1v17l-6-4-6 4z"/>',
  arrow: '<path d="M5 19 19 5M6 5h13v13"/>',
  rss: '<circle cx="5" cy="19" r="1"/><path d="M4 4a16 16 0 0 1 16 16M4 11a9 9 0 0 1 9 9"/>',
  calendar:
    '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
};
const icon = (name) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24">' + icons[name] + "</svg>";
const escapeText = (s) =>
  s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
};
const store = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
};
let editions,
  saved = read("fieldnote-saved", []),
  timer;
function notice(text) {
  $("status").textContent = text;
  clearTimeout(timer);
  timer = setTimeout(() => ($("status").textContent = ""), 2500);
}
function setTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  $("theme").innerHTML = icon(dark ? "sun" : "moon");
  $("theme").setAttribute(
    "aria-label",
    dark ? "Use light mode" : "Use dark mode",
  );
}
setTheme(read("fieldnote-dark", false));
$("theme").onclick = () => {
  const dark = !document.documentElement.classList.contains("dark");
  setTheme(dark);
  store("fieldnote-dark", dark);
};
const dialog = document.querySelector("dialog");
function show(title, body) {
  $("modal").innerHTML = '<h2 id="modal-title">' + title + "</h2>" + body;
  dialog.setAttribute("aria-labelledby", "modal-title");
  dialog.showModal();
}
$("rss").innerHTML = icon("rss") + "Subscribe";
$("rss").onclick = () => {
  const url = new URL("feed.xml", location.href).href;
  show(
    "Follow via RSS",
    '<p>Paste this link into your feed reader to get each edition. No account or email required.</p><input aria-label="Feed address" readonly value="' +
      escapeText(url) +
      '"><button class="solid" id="copy">Copy feed link</button>',
  );
  $("copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(url);
      $("copy").textContent = "Copied!";
    } catch {
      dialog.querySelector("input").select();
      $("copy").textContent = "Select and copy the link above";
    }
  };
};
$("about").onclick = () =>
  show(
    "How it works",
    "<p>Every morning at 08:13 IST, Fieldnote looks for stories published in the last 48 hours. We check OpenAI, Anthropic, Google AI, DeepMind, AWS, Databricks, Hugging Face, TechCrunch and arXiv.</p><p>Software ranks recent posts, favors measurable results and selects up to three different sources. Notes include publisher excerpts. Preprints have not necessarily been peer reviewed. Benchmark claims belong to the source.</p><p>Search all published editions by keyword or edition date. The dates on source links refer to the original publication. Saved stories stay in this browser.</p>",
  );
const dateText = (s, opts) =>
  new Date(s.slice(0, 10) + "T00:00Z").toLocaleDateString("en-GB", {
    timeZone: "UTC",
    ...opts,
  });
function draw(s, i, day, filtered = false) {
  const card = document.createElement("article");
  const url = new URL(s.url);
  if (url.protocol !== "https:") return;
  const note = escapeText(s.summary).replace(
    /\b\d+(?:[.,]\d+)?(?:%|[×x]| (?:billion|million|tokens per second|hours|minutes|GPUs|parameters|tokens)\b)/gi,
    "<strong>$&</strong>",
  );
  card.innerHTML = `<div class="frame"><canvas aria-hidden="true"></canvas><span class="idx">${String(i + 1).padStart(2, "0")}</span></div>
  <div class="meta"><span class="label">${escapeText(s.topic)}</span><button>${icon("save")}</button></div>
  <h2><a target="_blank" rel="noopener noreferrer" href="${escapeText(url.href)}">${escapeText(s.title)}</a></h2>
  <p>${note}</p>
  <div class="credit">${escapeText(s.source)} <i>·</i> ${dateText(s.published, { day: "numeric", month: "short" })} ${icon("arrow")}</div>`;
  if (filtered) card.querySelector(".idx").textContent = dateLabel(day);
  const button = card.querySelector("button");
  function update() {
    const active = saved.some((row) => row.url === s.url);
    button.setAttribute("aria-pressed", active);
    button.setAttribute("aria-label", "Save story: " + s.title);
    button.title = active ? "Remove from saved" : "Save story";
    $("count").textContent = saved.length || "";
  }
  update();
  button.onclick = () => {
    const included = saved.some((row) => row.url === s.url);
    saved = included
      ? saved.filter((row) => row.url !== s.url)
      : [{ ...s, day }, ...saved];
    notice(
      store("fieldnote-saved", saved)
        ? included
          ? "Removed from saved"
          : "Saved on this device"
        : "Storage unavailable. Changes last until reload.",
    );
    update();
    if (location.hash === "#saved") {
      render();
      const controls = $("stories").querySelectorAll("button");
      (controls[Math.min(i, controls.length - 1)] || $("stories")).focus();
    }
  };
  $("stories").append(card);
  window.drawArt(
    card.querySelector("canvas"),
    i % 3,
    Number(day.replaceAll("-", "")),
  );
}
const search = $("search");
const dateLabel = (day) =>
  dateText(day, { day: "numeric", month: "short", year: "numeric" });
function filters() {
  const key = location.hash.slice(1);
  const params = new URLSearchParams(
    key.startsWith("search?") ? key.slice(7) : "",
  );
  const date = params.get("date") || key;
  return {
    query: params.get("q") || "",
    date: /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : "",
  };
}
function applyFilters(date, typing = false) {
  const params = new URLSearchParams();
  if (search.value.trim()) params.set("q", search.value);
  if (date) params.set("date", date);
  const hash = params.size ? "#search?" + params : "#latest";
  if (typing) {
    const action = location.hash.startsWith("#search?")
      ? "replaceState"
      : "pushState";
    history[action](null, "", hash);
    render();
  } else location.hash = hash;
}
search.oninput = () => applyFilters(filters().date, true);
$("reset").onclick = () => {
  search.value = "";
  applyFilters("");
  search.focus();
};
$("calendar").onclick = () => {
  if (!editions) return;
  const selected = filters().date;
  const available = new Set(editions.map((e) => e.date));
  const months = [
    ...new Set(editions.map((e) => e.date.slice(0, 7))),
  ].reverse();
  let index = available.has(selected)
    ? months.indexOf(selected.slice(0, 7))
    : months.length - 1;
  show(
    "Choose an edition",
    '<p>Highlighted dates have a published brief.</p><div class="month"><button id="prev" aria-label="Previous month with editions">←</button><b aria-live="polite" id="month"></b><button id="next" aria-label="Next month with editions">→</button></div><div id="days"></div><button class="solid" id="any">All dates</button>',
  );
  function fill() {
    const month = months[index];
    const first = new Date(month + "-01T00:00Z");
    const last = new Date(
      Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0),
    ).getUTCDate();
    $("month").textContent = dateText(month + "-01", {
      month: "long",
      year: "numeric",
    });
    $("prev").disabled = index === 0;
    $("next").disabled = index === months.length - 1;
    $("days").innerHTML = "Mo Tu We Th Fr Sa Su"
      .split(" ")
      .map((x) => "<span>" + x + "</span>")
      .join("");
    for (let n = 1; n <= last; n++) {
      const day = month + "-" + String(n).padStart(2, "0");
      const cell = document.createElement("button");
      if (n === 1)
        cell.style.gridColumnStart = 1 + ((first.getUTCDay() + 6) % 7);
      cell.textContent = n;
      cell.disabled = !available.has(day);
      cell.setAttribute("aria-label", dateLabel(day));
      cell.setAttribute("aria-pressed", day === selected);
      cell.onclick = () => {
        dialog.close();
        applyFilters(day);
      };
      $("days").append(cell);
    }
  }
  $("prev").onclick = () => {
    index--;
    fill();
  };
  $("next").onclick = () => {
    index++;
    fill();
  };
  $("any").onclick = () => {
    dialog.close();
    applyFilters("");
  };
  fill();
};
function results(query, date) {
  const terms = query.toLowerCase().trim().split(/\s+/);
  const matches = [];
  for (const edition of editions) {
    if (date && date !== edition.date) continue;
    for (const s of edition.stories) {
      const text = [s.title, s.summary, s.source, s.topic]
        .join(" ")
        .toLowerCase();
      if (terms.every((term) => text.includes(term)))
        matches.push({ ...s, day: edition.date });
    }
  }
  $("heading").innerHTML = query
    ? "Search <em>Results</em>"
    : "Daily <em>Brief</em>";
  $("kicker").textContent = query
    ? "Fieldnote  /  Archive"
    : "AI  /  Data  /  Machine learning";
  $("stamp").textContent = "";
  $("matches").textContent =
    matches.length +
    (matches.length === 1 ? " story" : " stories") +
    (date ? " in this edition" : " across all editions");
  if (date && editions.find((e) => e.date === date)?.retrospective)
    $("matches").textContent += " · Retrospective edition";
  if (!matches.length) {
    $("stories").innerHTML =
      "<p>No matches. Try a different keyword or clear the filters.</p>";
    return;
  }
  let offset = 0;
  const more = document.createElement("button");
  more.className = "solid more";
  more.textContent = "Show more stories";
  function page() {
    more.remove();
    const start = offset;
    for (const story of matches.slice(offset, offset + 6))
      draw(story, offset++, story.day, true);
    if (offset < matches.length) $("stories").append(more);
    if (start) $("stories").children[start].querySelector("a").focus();
  }
  more.onclick = page;
  page();
}

function render() {
  if (!editions) return;
  const key = location.hash.slice(1) || "latest",
    archive = key === "archive",
    library = key === "saved";
  const { query, date } = filters();
  if (search.value !== query) search.value = query;
  $("calendar").disabled = false;
  $("calendar").innerHTML =
    icon("calendar") +
    (date && editions.some((e) => e.date === date)
      ? dateLabel(date)
      : "All dates");
  $("reset").hidden = !(query || date);
  $("matches").textContent = "";
  const edition = editions.find((e) => e.date === key) || editions[0];
  const day = edition.date;
  const rows = library ? saved : edition.stories;
  document.querySelectorAll("nav a").forEach((a) => {
    if (
      a.hash ===
      "#" + (archive || library ? key : key === day ? "archive" : "latest")
    )
      a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  $("count").textContent = saved.length || "";
  $("kicker").textContent = archive
    ? "Past editions"
    : library
      ? "Personal collection"
      : "AI  /  Data  /  Machine learning";
  $("heading").innerHTML = archive
    ? "The <em>Archive</em>"
    : library
      ? "Saved <em>Stories</em>"
      : "Daily <em>Brief</em>";
  $("stamp").innerHTML =
    archive || library
      ? ""
      : `<a href="#archive">${icon("calendar")}${dateText(day, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</a><span>${rows.length} ${rows.length === 1 ? "story" : "stories"} · 1 min read</span>`;
  $("stories").replaceChildren();
  if (query || date) return results(query, date);
  if (archive) {
    const count = editions.reduce((n, e) => n + e.stories.length, 0);
    $("stamp").textContent =
      editions.length + " editions · " + count + " stories";
    let month = "";
    for (const e of editions) {
      if (e.date.slice(0, 7) !== month) {
        month = e.date.slice(0, 7);
        const label = document.createElement("h2");
        label.className = "month-heading";
        label.textContent = dateText(e.date, {
          month: "long",
          year: "numeric",
        });
        $("stories").append(label);
      }
      const link = document.createElement("a");
      link.className = "issue";
      link.href = "#" + e.date;
      const titles = e.stories
        .map((s) => "<li>" + escapeText(s.title) + "</li>")
        .join("");
      link.innerHTML =
        "<b>" +
        dateText(e.date, { weekday: "short", day: "numeric", month: "short" }) +
        "<small>" +
        (e.retrospective ? "Retrospective" : "Daily brief") +
        "</small></b><ul>" +
        titles +
        "</ul>" +
        icon("arrow");
      $("stories").append(link);
    }
  } else if (!rows.length) {
    $("stories").innerHTML =
      '<p>Use the bookmark on a story to keep it here. <a href="#latest">Browse the daily brief ↗</a></p>';
  } else rows.forEach((s, i) => draw(s, i, s.day || day));
}
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});
fetch("editions.json", { cache: "no-cache" })
  .then((r) => r.json())
  .then((data) => {
    editions = data;
    render();
  })
  .catch(() => {
    $("stories").innerHTML =
      '<p>The edition couldn’t load. <a href="">Try again</a> or <a href="feed.xml">read via RSS</a>.</p>';
  });
