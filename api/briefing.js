const fs = require("node:fs/promises");
const path = require("node:path");

const WEATHER_CODES = {
  0: "Ciel clair",
  1: "Plutot degage",
  2: "Partiellement nuageux",
  3: "Couvert",
  45: "Brouillard",
  48: "Brouillard givrant",
  51: "Bruine faible",
  53: "Bruine",
  55: "Bruine dense",
  61: "Pluie faible",
  63: "Pluie",
  65: "Pluie forte",
  71: "Neige faible",
  73: "Neige",
  75: "Neige forte",
  80: "Averses faibles",
  81: "Averses",
  82: "Averses fortes",
  95: "Orage"
};

const NEWS_QUERIES = {
  "Actus broadcast et medias": "broadcast media OR audiovisuel OR television france",
  "Innovation medias": "innovation medias streaming IA broadcast",
  "EI-tech": "intelligence artificielle tech Europe",
  "Crypto et marches": "crypto marche bitcoin finance",
  "Jeux video": "jeux video industrie",
  Perpignan: "Perpignan actualite",
  France: "France actualite",
  Paris: "Paris actualite",
  Levallois: "Levallois actualite",
  Geopolitique: "geopolitique monde",
  Monde: "actualite internationale monde",
  Espace: "espace science actualite",
  "Nature et climat": "nature climat biodiversite"
};

async function readConfig() {
  const file = path.join(process.cwd(), "config.json");
  const raw = await fs.readFile(file, "utf8");
  return JSON.parse(raw);
}

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "s-maxage=180, stale-while-revalidate=300");
  res.end(JSON.stringify(body));
}

function getDayWindow() {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Paris",
    year: "numeric",
    month: "2-digit",
    day: "2-digit"
  });
  const today = formatter.format(new Date());
  return {
    today,
    start: new Date(`${today}T00:00:00+02:00`),
    end: new Date(`${today}T23:59:59+02:00`)
  };
}

function unfoldIcs(input) {
  return input.replace(/\r?\n[ \t]/g, "");
}

function parseIcsDate(value) {
  if (!value) return null;
  const clean = value.trim();
  if (/^\d{8}$/.test(clean)) {
    return new Date(`${clean.slice(0, 4)}-${clean.slice(4, 6)}-${clean.slice(6, 8)}T00:00:00+02:00`);
  }
  const match = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})Z?$/);
  if (!match) return null;
  const [, year, month, day, hour, minute, second] = match;
  if (clean.endsWith("Z")) {
    return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}Z`);
  }
  return new Date(`${year}-${month}-${day}T${hour}:${minute}:${second}+02:00`);
}

function getIcsValue(lines, name) {
  const line = lines.find((entry) => entry.startsWith(`${name}:`) || entry.startsWith(`${name};`));
  if (!line) return "";
  return line.slice(line.indexOf(":") + 1).replace(/\\,/g, ",").replace(/\\n/g, " ").trim();
}

function parseIcsEvents(ics) {
  const { start, end } = getDayWindow();
  return unfoldIcs(ics)
    .split("BEGIN:VEVENT")
    .slice(1)
    .map((block) => block.split(/\r?\n/))
    .map((lines) => ({
      title: getIcsValue(lines, "SUMMARY") || "Evenement",
      start: parseIcsDate(getIcsValue(lines, "DTSTART")),
      end: parseIcsDate(getIcsValue(lines, "DTEND")),
      location: getIcsValue(lines, "LOCATION"),
      url: getIcsValue(lines, "URL")
    }))
    .filter((event) => event.start && event.start <= end && (!event.end || event.end >= start))
    .sort((a, b) => a.start - b.start)
    .map((event) => ({
      ...event,
      start: event.start.toISOString(),
      end: event.end ? event.end.toISOString() : event.start.toISOString()
    }));
}

async function fetchCalendar(config) {
  if (!process.env.GOOGLE_CALENDAR_ICS_URL) {
    return {
      status: "snapshot",
      events: config.calendar.events,
      message: "Ajoute GOOGLE_CALENDAR_ICS_URL dans Vercel pour synchroniser ton Google Calendar prive en temps reel."
    };
  }

  const response = await fetch(process.env.GOOGLE_CALENDAR_ICS_URL, { cache: "no-store" });
  if (!response.ok) throw new Error("Google Calendar ICS indisponible");
  const text = await response.text();
  return {
    status: "live",
    events: parseIcsEvents(text),
    message: "Google Calendar synchronise"
  };
}

async function fetchWeather(locations) {
  return Promise.all(locations.map(async (location) => {
    const params = new URLSearchParams({
      latitude: location.latitude,
      longitude: location.longitude,
      current: "temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m",
      timezone: "Europe/Paris"
    });
    const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!response.ok) throw new Error("Open-Meteo indisponible");
    const payload = await response.json();
    const current = payload.current;
    return {
      name: location.name,
      temperature: Math.round(current.temperature_2m),
      humidity: current.relative_humidity_2m,
      wind: Math.round(current.wind_speed_10m),
      code: current.weather_code,
      summary: WEATHER_CODES[current.weather_code] || "Conditions variables"
    };
  }));
}

async function fetchBitcoin() {
  const response = await fetch("https://api.coingecko.com/api/v3/simple/price?ids=bitcoin&vs_currencies=eur,usd&include_24hr_change=true");
  if (!response.ok) throw new Error("CoinGecko indisponible");
  const payload = await response.json();
  return {
    eur: payload.bitcoin.eur,
    usd: payload.bitcoin.usd,
    change24h: payload.bitcoin.eur_24h_change
  };
}

function readXmlTag(item, tag) {
  const match = item.match(new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, "i"));
  if (!match) return "";
  return match[1]
    .replace("<![CDATA[", "")
    .replace("]]>", "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, "\"")
    .replace(/&#39;/g, "'")
    .replace(/<[^>]*>/g, "")
    .trim();
}

async function fetchTopicNews(topic) {
  const query = NEWS_QUERIES[topic] || topic;
  const params = new URLSearchParams({
    q: `${query} when:6h`,
    hl: "fr",
    gl: "FR",
    ceid: "FR:fr"
  });
  const response = await fetch(`https://news.google.com/rss/search?${params}`);
  if (!response.ok) throw new Error(`Google News indisponible: ${topic}`);
  const xml = await response.text();
  const items = xml.split("<item>").slice(1, 4).map((item) => ({
    title: readXmlTag(item, "title"),
    source: readXmlTag(item, "source"),
    url: readXmlTag(item, "link"),
    publishedAt: readXmlTag(item, "pubDate")
  })).filter((item) => item.title);
  return { topic, query, items };
}

async function fetchNews(topics) {
  const settled = await Promise.allSettled(topics.map(fetchTopicNews));
  return settled.map((result, index) => result.status === "fulfilled"
    ? result.value
    : { topic: topics[index], query: NEWS_QUERIES[topics[index]] || topics[index], items: [] });
}

module.exports = async function handler(req, res) {
  try {
    const config = await readConfig();
    const [calendar, weather, bitcoin, news] = await Promise.all([
      fetchCalendar(config),
      fetchWeather(config.locations),
      fetchBitcoin(),
      fetchNews(config.watchTopics)
    ]);

    json(res, 200, {
      generatedAt: new Date().toISOString(),
      profile: config.profile,
      links: config.links,
      calendar: { ...config.calendar, ...calendar },
      weather,
      bitcoin,
      news
    });
  } catch (error) {
    json(res, 500, {
      generatedAt: new Date().toISOString(),
      error: error.message
    });
  }
};
