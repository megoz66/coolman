const FALLBACK = {
  generatedAt: new Date().toISOString(),
  profile: {
    name: "C. Gomez",
    timezone: "Europe/Paris",
    projectWeekStart: "2026-01-05"
  },
  calendar: {
    url: "https://calendar.google.com/calendar/u/0/r/day",
    status: "snapshot",
    message: "Mode local",
    events: [
      {
        title: "Depart Toinou",
        start: "2026-05-17T15:30:00+02:00",
        end: "2026-05-17T16:30:00+02:00",
        url: "https://calendar.google.com/calendar/u/0/r/day"
      }
    ]
  },
  links: [
    { label: "Jira RMC BFM", hint: "Travail", url: "https://jira.bfmtv.com" },
    { label: "Confluence RMC BFM", hint: "Documentation", url: "https://confluence.bfmtv.com" },
    { label: "GitHub", hint: "megoz66", url: "https://github.com/megoz66" },
    { label: "X", hint: "C Gomez / CEDAR Gomez Girseda", url: "https://x.com/search?q=C%20Gomez%20CEDAR%20Gomez%20GIRSEDA" },
    { label: "MREL", hint: "Adresse Notion non trouvee", url: "#" }
  ],
  weather: [],
  bitcoin: null,
  news: []
};

const $ = (selector) => document.querySelector(selector);

function formatTime(date, timezone) {
  return new Intl.DateTimeFormat("fr-FR", {
    hour: "2-digit",
    minute: "2-digit",
    timeZone: timezone
  }).format(date);
}

function formatDay(date, timezone) {
  return new Intl.DateTimeFormat("fr-FR", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: timezone
  }).format(date);
}

function formatMoney(value) {
  return new Intl.NumberFormat("fr-FR", {
    style: "currency",
    currency: "EUR",
    maximumFractionDigits: 0
  }).format(value);
}

async function loadBriefing() {
  try {
    const response = await fetch("/api/briefing", { cache: "no-store" });
    if (!response.ok) throw new Error("API indisponible");
    return await response.json();
  } catch {
    return FALLBACK;
  }
}

function setClock(data) {
  const now = new Date();
  const timezone = data.profile.timezone;
  $("#paris-time").textContent = formatTime(now, timezone);
  $("#paris-date").textContent = formatDay(now, timezone);
  $("#today-title").textContent = `Bonjour ${data.profile.name}`;
  $("#today-subtitle").textContent = `Paris · ${formatDay(now, timezone)} · briefing temps reel`;
}

function projectWeek(startDate) {
  const start = new Date(`${startDate}T00:00:00+01:00`);
  const now = new Date();
  const days = Math.max(0, Math.floor((now - start) / 86400000));
  return Math.floor(days / 7) + 1;
}

function renderProject(data) {
  const events = data.calendar.events || [];
  $("#project-week").textContent = `S${String(projectWeek(data.profile.projectWeekStart)).padStart(2, "0")}`;
  $("#project-focus").textContent = events.length
    ? `${events.length} point(s) calendrier aujourd'hui`
    : "Aucune contrainte calendrier aujourd'hui";
}

function renderAgenda(data) {
  const timezone = data.profile.timezone;
  const events = [...(data.calendar.events || [])].sort((a, b) => new Date(a.start) - new Date(b.start));
  const list = $("#agenda-list");
  list.innerHTML = "";
  $("#calendar-link").href = data.calendar.url;
  $("#agenda-count").textContent = String(events.length);
  $("#agenda-next").textContent = events[0] ? `Prochain: ${events[0].title}` : "Journee libre pour le moment";

  if (!events.length) {
    list.innerHTML = `
      <li class="agenda-item">
        <span class="agenda-time">Libre</span>
        <span>
          <strong class="agenda-title">Aucun evenement aujourd'hui</strong>
          <span class="agenda-meta">${data.calendar.message || "Google Calendar synchronise"}</span>
        </span>
      </li>`;
    return;
  }

  for (const event of events) {
    const start = new Date(event.start);
    const end = new Date(event.end);
    const item = document.createElement("li");
    item.className = "agenda-item";
    item.innerHTML = `
      <span class="agenda-time">${formatTime(start, timezone)}-${formatTime(end, timezone)}</span>
      <span>
        <a class="agenda-title" href="${event.url || data.calendar.url}" target="_blank" rel="noreferrer">${event.title}</a>
        <span class="agenda-meta">${event.location || data.calendar.message || "Google Calendar"}</span>
      </span>`;
    list.appendChild(item);
  }
}

function renderWeather(data) {
  const list = $("#weather-list");
  list.innerHTML = "";
  const reports = data.weather || [];
  if (!reports.length) {
    $("#weather-temp").textContent = "--";
    $("#weather-detail").textContent = "Meteo en attente";
    list.innerHTML = '<p class="muted">Meteo temps reel indisponible pour le moment.</p>';
    return;
  }

  reports.forEach((report, index) => {
    const card = document.createElement("section");
    card.className = "weather-card";
    card.innerHTML = `
      <span>
        <strong>${report.name}</strong>
        <span class="agenda-meta">${report.summary} · vent ${report.wind} km/h · humidite ${report.humidity}%</span>
      </span>
      <strong>${report.temperature}°C</strong>`;
    list.appendChild(card);
    if (index === 0) {
      $("#weather-temp").textContent = `${report.temperature}°C`;
      $("#weather-detail").textContent = `${report.name} · ${report.summary}`;
    }
  });
}

function renderBitcoin(data) {
  if (!data.bitcoin) {
    $("#btc-price").textContent = "--";
    $("#btc-change").textContent = "BTC en attente";
    return;
  }
  $("#btc-price").textContent = formatMoney(data.bitcoin.eur);
  $("#btc-change").textContent = `${data.bitcoin.change24h >= 0 ? "+" : ""}${data.bitcoin.change24h.toFixed(2)}% sur 24h`;
}

function renderLinks(data) {
  const links = $("#quick-links");
  links.innerHTML = "";
  for (const link of data.links || []) {
    const anchor = document.createElement("a");
    anchor.className = "quick-link";
    anchor.href = link.url;
    anchor.target = link.url === "#" ? "_self" : "_blank";
    anchor.rel = "noreferrer";
    anchor.innerHTML = `<strong>${link.label}</strong><span>${link.hint || "Ouvrir"}</span>`;
    links.appendChild(anchor);
  }
}

function renderWatch(data) {
  const topics = $("#watch-topics");
  topics.innerHTML = "";
  for (const topic of data.news || []) {
    const node = document.createElement("section");
    node.className = "topic";
    const items = topic.items && topic.items.length
      ? topic.items.map((item) => `
          <a href="${item.url}" target="_blank" rel="noreferrer">
            ${item.title}
            <small>${item.source || "Source"} · ${item.publishedAt ? formatTime(new Date(item.publishedAt), data.profile.timezone) : "recent"}</small>
          </a>`).join("")
      : `<a href="https://news.google.com/search?q=${encodeURIComponent(topic.query)}&hl=fr&gl=FR&ceid=FR:fr" target="_blank" rel="noreferrer">Ouvrir les dernieres actus</a>`;
    node.innerHTML = `
      <h3>${topic.topic}</h3>
      <div class="topic-links">${items}</div>`;
    topics.appendChild(node);
  }
  $("#watch-updated").textContent = `Mis a jour ${formatTime(new Date(data.generatedAt), data.profile.timezone)}`;
}

function render(data) {
  setClock(data);
  renderProject(data);
  renderAgenda(data);
  renderWeather(data);
  renderBitcoin(data);
  renderLinks(data);
  renderWatch(data);
}

async function refresh() {
  const data = await loadBriefing();
  render(data);
  window.currentBriefing = data;
}

async function init() {
  await refresh();
  setInterval(() => setClock(window.currentBriefing || FALLBACK), 15000);
  setInterval(refresh, 180000);
  $("#refresh-weather").addEventListener("click", refresh);
}

init();
