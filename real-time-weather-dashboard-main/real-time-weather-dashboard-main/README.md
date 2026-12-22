# WeatherNow • Real-Time Weather Dashboard

**Designed & Developed by [Sahil Gondaliya](#author)**

A modern, ultra-clean, industry-ready **Real-Time Weather Dashboard** built with semantic **HTML5**, glassmorphic **CSS3**, and zero-dependency **Vanilla JavaScript (ES6+)**. It automatically detects your real-time **city & country**, continuously syncs live meteorological and air quality data in the background, and renders interactive data visualizations with zero build step and zero API keys required.

---

## ✨ Key Features

- **Real-Time Auto-Locate (City & Country)**
  - Multi-layer automatic detection on startup: checks granted GPS permissions first, otherwise instantly resolves city, region, country, coordinates, and timezone via a resilient CORS-friendly IP geolocation cascade (`ipwho.is` → `geojs.io` → `ipapi.co`).
  - One-click **Locate Me** button triggers high-accuracy browser GPS with dual reverse geocoding (`BigDataCloud` → `OpenStreetMap Nominatim`) and graceful IP fallback.
  - Displays a live `GPS · Auto-Located` or `IP · Auto-Located` badge in the hero card.
- **Live Background Weather Sync**
  - Automatic silent refresh every **5 minutes** with a live countdown (`Next sync …`) and top hairline sync progress bar.
  - Automatically re-syncs when returning to a stale tab (`visibilitychange`) or when connectivity returns (`online`).
  - Real-time status pill (`Live Telemetry`, `Syncing Live…`, `Offline Mode`).
- **Rich Meteorological & Air Quality Telemetry**
  - Current temperature, feels-like, daily high/low, humidity + dew point, wind speed + gusts + rotating SVG compass dial.
  - **Air Quality Index (US AQI)** with PM2.5 / PM10 breakdown and visual spectrum marker.
  - **UV Index** with real-time protection guidance and daily maximum.
  - **Interactive Daylight Sun Arc** showing exact live sun position, daylight duration, and countdown to sunrise/sunset.
  - Atmospheric strip for **precipitation**, **pressure**, **visibility**, and **cloud cover**.
  - **Smart Weather Insight** summary generated dynamically from active conditions.
- **Interactive Forecasts**
  - **24-Hour Forecast** aligned accurately to the *selected city's* timezone, featuring a smooth native **SVG temperature trend curve** and rain probability pills.
  - **7-Day Expandable Forecast** with proportional temperature range bars — click any day to reveal peak UV, max wind, total rain, and sun cycle.
- **Ultra-Premium Glassmorphic Bento UI**
  - Dynamic weather themes (`clear-day`, `clear-night`, `cloudy`, `rain`, `heavy-rain`, `thunderstorm`, `snow`, `fog`) with subtle ambient canvas weather effects respecting `prefers-reduced-motion`.
  - Layout-matched **shimmer skeleton loader** on initial load.
  - Spotlight search bar with debounced autocomplete, keyboard shortcuts (`/` or `Ctrl+K`), Arrow-key navigation, **Pinned Favorites**, and **Recent Searches** persisted in `localStorage`.
  - Instant **Metric (°C, km/h, km) ↔ Imperial (°F, mph, mi)** switching without extra API calls.
  - PWA-ready `manifest.webmanifest`.

---

## 🛠️ Tech Stack & APIs

| Layer | Technology |
|---|---|
| **Markup** | Semantic HTML5, ARIA roles, Web App Manifest |
| **Styling** | CSS3 Custom Properties, Glassmorphism, Bento Grid, Flexbox, `prefers-reduced-motion` |
| **Logic** | Vanilla ES6+ JavaScript, `fetch` + `AbortController`, `Promise.allSettled`, `Intl.DateTimeFormat`, XSS-safe DOM escaping |
| **Weather API** | [Open-Meteo Forecast API](https://open-meteo.com/) |
| **Air Quality API** | [Open-Meteo Air Quality API](https://open-meteo.com/en/docs/air-quality-api) |
| **Geocoding** | Open-Meteo Geocoding API |
| **Auto-Locate** | Browser Geolocation API, BigDataCloud, Nominatim, `ipwho.is`, `geojs.io`, `ipapi.co` |

---

## 📁 Project Structure

```text
real-time-weather-dashboard-main/
├── index.html              # Semantic HTML5 layout & inline SVG graphics
├── style.css               # Ultra-clean glassmorphic bento design system
├── script.js               # Auto-locate, live sync, AQI/UV, charts & state engine
├── manifest.webmanifest    # Progressive Web App metadata
├── README.md               # Project documentation
└── assets/
    └── icons/              # Custom vector weather icons & logo
```

---

## 🚀 Running Locally

No build tools or package installation required.

```bash
# Option 1: Python
python -m http.server 8000

# Option 2: Node.js
npx serve .
```

Then open `http://localhost:8000` in any modern browser. (Serving over `http://localhost` or `https://` enables full browser GPS geolocation support.)

---

## Author

- **Developer:** **Sahil Gondaliya**
- **Project:** WeatherNow — Real-Time Weather Dashboard
- **Weather Data:** Courtesy of [Open-Meteo](https://open-meteo.com/) (CC BY 4.0)
