# Coolman

Dashboard personnel de briefing matinal.

## Lancer

En local:

```bash
npx vercel dev
```

## Contenu

- vue d'ensemble du matin
- agenda Google en temps reel via `GOOGLE_CALENDAR_ICS_URL`
- meteo Paris, Levallois et Perpignan via Open-Meteo
- prix du Bitcoin via CoinGecko
- fuseau horaire Paris
- semaine projet
- liens rapides Jira, Confluence, GitHub, X et MREL
- veille par themes via Google News RSS, filtree sur les dernieres heures

## Configuration Vercel

Ajoute `GOOGLE_CALENDAR_ICS_URL` dans les variables d'environnement Vercel avec l'adresse ICS secrete de Google Calendar:

`Google Calendar > Parametres > ton agenda > Integrer l'agenda > Adresse secrete au format iCal`

Les URLs internes Jira/Confluence/MREL sont dans `config.json` pour pouvoir etre corrigees sans toucher au code.
