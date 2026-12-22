/**
 * ==============================================================================
 * WeatherNow • Real-Time Weather Dashboard
 * Production-Grade Vanilla JavaScript (ES6+) Engine
 * Features: Auto-Locate (GPS + IP), Live Background Sync, Forecast + AQI + UV,
 *           SVG Temperature Curve, Daylight Sun Arc, Ambient Weather FX
 * Designed & Developed by Sahil Gondaliya
 * ==============================================================================
 */

'use strict';

/* ------------------------------------------------------------------------------
 * Configuration & Constants
 * ------------------------------------------------------------------------------ */
const CONFIG = {
  FALLBACK_CITY: {
    name: 'Hyderabad',
    admin1: 'Telangana',
    country: 'India',
    country_code: 'IN',
    latitude: 17.385,
    longitude: 78.4867,
    timezone: 'Asia/Kolkata',
    source: 'default'
  },
  API: {
    GEOCODING: 'https://geocoding-api.open-meteo.com/v1/search',
    WEATHER: 'https://api.open-meteo.com/v1/forecast',
    AIR_QUALITY: 'https://air-quality-api.open-meteo.com/v1/air-quality',
    REV_BIGDATACLOUD: 'https://api.bigdatacloud.net/data/reverse-geocode-client',
    REV_NOMINATIM: 'https://nominatim.openstreetmap.org/reverse',
    IP_PROVIDERS: [
      'https://ipwho.is/',
      'https://get.geojs.io/v1/ip/geo.json',
      'https://ipapi.co/json/'
    ]
  },
  STORAGE_KEYS: {
    RECENT: 'weathernow_recent_v2',
    FAVORITES: 'weathernow_favorites_v2',
    UNIT: 'weathernow_unit_v2',
    LAST_LOCATION: 'weathernow_last_location_v2'
  },
  MAX_RECENT: 5,
  MAX_FAVORITES: 5,
  DEBOUNCE_MS: 280,
  REQUEST_TIMEOUT_MS: 9000,
  CACHE_TTL_MS: 120000,          // 2 minutes cache
  AUTO_SYNC_INTERVAL_MS: 300000, // 5 minutes live auto-sync
  STALE_ON_FOCUS_MS: 120000      // Sync on tab return if older than 2 minutes
};

/* ------------------------------------------------------------------------------
 * Reactive Application State
 * ------------------------------------------------------------------------------ */
const AppState = {
  unit: 'C', // 'C' (metric) | 'F' (imperial)
  isSyncing: false,
  hasLoadedOnce: false,
  currentLocation: null,
  weatherData: null,
  aqiData: null,
  lastUpdatedAt: 0,
  nextSyncAt: 0,
  recentCities: [],
  favoriteCities: [],
  cache: new Map(),
  debounceTimer: null,
  activeFetchController: null,
  suggestController: null,
  selectedSuggestionIndex: -1,
  autoSyncTimer: null,
  clockTimer: null,
  fxController: null
};

/* ------------------------------------------------------------------------------
 * WMO Weather Code Table
 * ------------------------------------------------------------------------------ */
const WMO_MAP = {
  0:  { desc: 'Clear Sky',            day: 'clear-day.svg',         night: 'clear-night.svg',         tDay: 'clear-day',    tNight: 'clear-night',  fx: 'stars' },
  1:  { desc: 'Mainly Clear',         day: 'clear-day.svg',         night: 'clear-night.svg',         tDay: 'clear-day',    tNight: 'clear-night',  fx: 'stars' },
  2:  { desc: 'Partly Cloudy',        day: 'partly-cloudy-day.svg', night: 'partly-cloudy-night.svg', tDay: 'cloudy',       tNight: 'cloudy',       fx: 'none'  },
  3:  { desc: 'Overcast',             day: 'cloudy.svg',            night: 'cloudy.svg',              tDay: 'cloudy',       tNight: 'cloudy',       fx: 'none'  },
  45: { desc: 'Foggy',                day: 'fog.svg',               night: 'fog.svg',                 tDay: 'fog',          tNight: 'fog',          fx: 'mist'  },
  48: { desc: 'Rime Fog',             day: 'fog.svg',               night: 'fog.svg',                 tDay: 'fog',          tNight: 'fog',          fx: 'mist'  },
  51: { desc: 'Light Drizzle',        day: 'drizzle.svg',           night: 'drizzle.svg',             tDay: 'rain',         tNight: 'rain',         fx: 'rain'  },
  53: { desc: 'Moderate Drizzle',     day: 'drizzle.svg',           night: 'drizzle.svg',             tDay: 'rain',         tNight: 'rain',         fx: 'rain'  },
  55: { desc: 'Dense Drizzle',        day: 'drizzle.svg',           night: 'drizzle.svg',             tDay: 'rain',         tNight: 'rain',         fx: 'rain'  },
  56: { desc: 'Freezing Drizzle',     day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  57: { desc: 'Dense Freezing Rain',  day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  61: { desc: 'Light Rain',           day: 'rain.svg',              night: 'rain.svg',                tDay: 'rain',         tNight: 'rain',         fx: 'rain'  },
  63: { desc: 'Moderate Rain',        day: 'rain.svg',              night: 'rain.svg',                tDay: 'rain',         tNight: 'rain',         fx: 'rain'  },
  65: { desc: 'Heavy Rain',           day: 'heavy-rain.svg',        night: 'heavy-rain.svg',          tDay: 'heavy-rain',   tNight: 'heavy-rain',   fx: 'heavy-rain' },
  66: { desc: 'Freezing Rain',        day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  67: { desc: 'Heavy Freezing Rain',  day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  71: { desc: 'Light Snow',           day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  73: { desc: 'Moderate Snow',        day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  75: { desc: 'Heavy Snow',           day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  77: { desc: 'Snow Grains',          day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  80: { desc: 'Light Showers',        day: 'rain.svg',              night: 'rain.svg',                tDay: 'rain',         tNight: 'rain',         fx: 'rain'  },
  81: { desc: 'Moderate Showers',     day: 'rain.svg',              night: 'rain.svg',                tDay: 'rain',         tNight: 'rain',         fx: 'rain'  },
  82: { desc: 'Heavy Showers',        day: 'heavy-rain.svg',        night: 'heavy-rain.svg',          tDay: 'heavy-rain',   tNight: 'heavy-rain',   fx: 'heavy-rain' },
  85: { desc: 'Light Snow Showers',   day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  86: { desc: 'Heavy Snow Showers',   day: 'snow.svg',              night: 'snow.svg',                tDay: 'snow',         tNight: 'snow',         fx: 'snow'  },
  95: { desc: 'Thunderstorm',         day: 'thunderstorm.svg',      night: 'thunderstorm.svg',        tDay: 'thunderstorm', tNight: 'thunderstorm', fx: 'heavy-rain' },
  96: { desc: 'Thunderstorm w/ Hail', day: 'thunderstorm.svg',      night: 'thunderstorm.svg',        tDay: 'thunderstorm', tNight: 'thunderstorm', fx: 'heavy-rain' },
  99: { desc: 'Severe Thunderstorm',  day: 'thunderstorm.svg',      night: 'thunderstorm.svg',        tDay: 'thunderstorm', tNight: 'thunderstorm', fx: 'heavy-rain' }
};

/* ------------------------------------------------------------------------------
 * DOM Cache
 * ------------------------------------------------------------------------------ */
const $ = (id) => document.getElementById(id);

const DOM = {
  // Status & Progress
  syncBar: $('sync-progress-bar'),
  syncPill: $('sync-status-pill'),
  syncText: $('sync-status-text'),
  toastContainer: $('toast-container'),
  fxCanvas: $('weather-fx-canvas'),

  // Header
  liveTime: $('live-time'),
  liveTz: $('live-tz'),
  liveDate: $('live-date'),
  unitCBtn: $('unit-c-btn'),
  unitFBtn: $('unit-f-btn'),
  geoBtn: $('geo-btn'),
  refreshBtn: $('refresh-btn'),

  // Search & Strip
  searchForm: $('search-form'),
  cityInput: $('city-input'),
  clearSearchBtn: $('clear-search-btn'),
  searchBtn: $('search-btn'),
  searchSuggestions: $('search-suggestions'),
  quickChips: document.querySelectorAll('.quick-chip'),
  favoritesBar: $('favorites-bar'),
  favoritesChips: $('favorites-chips-container'),
  recentBar: $('recent-searches-bar'),
  recentChips: $('recent-chips-container'),
  clearRecentBtn: $('clear-recent-btn'),

  // Views
  loadingSkeleton: $('loading-indicator'),
  loadingText: $('loading-text'),
  errorCard: $('error-card'),
  errorTitle: $('error-title'),
  errorMessage: $('error-message'),
  errorRetryBtn: $('error-retry-btn'),
  errorLocateBtn: $('error-locate-btn'),
  dashboard: $('weather-dashboard'),

  // Hero Card
  cityName: $('current-city-name'),
  countryName: $('current-country-name'),
  sourceBadge: $('location-source-badge'),
  favoriteBtn: $('favorite-btn'),
  dayNightBadge: $('day-night-badge'),
  dayNightText: $('day-night-text'),
  weatherIcon: $('current-weather-icon'),
  currentTemp: $('current-temp'),
  currentTempUnit: $('current-temp-unit'),
  condition: $('current-condition'),
  feelsLike: $('feels-like-temp'),
  heroHigh: $('hero-high-temp'),
  heroLow: $('hero-low-temp'),
  insightText: $('weather-insight-text'),
  lastUpdated: $('last-updated-time'),
  nextSyncText: $('next-sync-text'),
  coordsText: $('city-coords-text'),

  // Bento Metrics
  humidity: $('metric-humidity'),
  humidityBar: $('humidity-bar'),
  humidityStatus: $('humidity-status'),
  dewpoint: $('metric-dewpoint'),

  windSpeed: $('metric-wind-speed'),
  windDir: $('metric-wind-dir'),
  windGust: $('metric-wind-gust'),
  compassArrow: $('compass-arrow'),

  aqi: $('metric-aqi'),
  aqiBadge: $('aqi-status-badge'),
  aqiMarker: $('aqi-marker'),
  pmSummary: $('metric-pm-summary'),

  uv: $('metric-uv'),
  uvBadge: $('uv-status-badge'),
  uvMarker: $('uv-marker'),
  uvTip: $('metric-uv-tip'),

  daylightDuration: $('daylight-duration'),
  sunArcProgress: $('sun-arc-progress'),
  sunGlowDot: $('sun-glow-dot'),
  sunPosDot: $('sun-position-dot'),
  sunrise: $('metric-sunrise'),
  sunset: $('metric-sunset'),
  sunPhase: $('sun-phase-label'),

  // Secondary Strip
  precip: $('metric-precip'),
  precipBadge: $('precip-status-badge'),
  pressure: $('metric-pressure'),
  pressureStatus: $('pressure-status'),
  visibility: $('metric-visibility'),
  visibilityStatus: $('visibility-status'),
  cloud: $('metric-cloud'),
  cloudStatus: $('cloud-status'),

  // Forecasts
  hourlyChartWrap: $('hourly-chart-wrap'),
  hourlyTrack: $('hourly-track'),
  hourlyLeft: $('hourly-scroll-left'),
  hourlyRight: $('hourly-scroll-right'),
  dailyTrack: $('daily-track'),

  // Footer
  footerYear: $('footer-year')
};

/* ------------------------------------------------------------------------------
 * Security & Formatting Utilities
 * ------------------------------------------------------------------------------ */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function toF(c) { return (c * 9) / 5 + 32; }
function toMph(kmh) { return kmh * 0.621371; }
function toMi(km) { return km * 0.621371; }

function convertTemp(celsius) {
  if (celsius === null || celsius === undefined || Number.isNaN(celsius)) return null;
  return AppState.unit === 'F' ? toF(celsius) : celsius;
}

function fmtTemp(celsius, withUnit = true) {
  const val = convertTemp(celsius);
  if (val === null) return '--';
  const rounded = Math.round(val);
  return withUnit ? `${rounded}°${AppState.unit}` : `${rounded}`;
}

function fmtWind(kmh) {
  if (kmh === null || kmh === undefined || Number.isNaN(kmh)) return { num: '--', unit: AppState.unit === 'F' ? 'mph' : 'km/h' };
  const val = AppState.unit === 'F' ? toMph(kmh) : kmh;
  return { num: val.toFixed(1), unit: AppState.unit === 'F' ? 'mph' : 'km/h' };
}

function fmtVisibility(meters) {
  if (meters === null || meters === undefined || Number.isNaN(meters)) return '--';
  const km = meters / 1000;
  if (AppState.unit === 'F') {
    return `${toMi(km).toFixed(1)} mi`;
  }
  return km >= 10 ? `${Math.round(km)} km` : `${km.toFixed(1)} km`;
}

function getWindCardinal(deg) {
  if (deg === null || deg === undefined || Number.isNaN(deg)) return '—';
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  return dirs[Math.round((((deg % 360) + 360) % 360) / 22.5) % 16];
}

function getWeatherInfo(code, isDay = 1) {
  const entry = WMO_MAP[code] || WMO_MAP[0];
  const day = Boolean(isDay);
  return {
    desc: entry.desc,
    icon: `assets/icons/${day ? entry.day : entry.night}`,
    theme: day ? entry.tDay : entry.tNight,
    fx: !day && entry.fx === 'stars' ? 'stars' : (entry.fx === 'stars' ? 'none' : entry.fx)
  };
}

function fmtIsoTime12(iso) {
  if (!iso || typeof iso !== 'string') return '--:--';
  const timePart = iso.split('T')[1];
  if (!timePart) return '--:--';
  const [hStr, mStr] = timePart.split(':');
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return '--:--';
  const ampm = h >= 12 ? 'PM' : 'AM';
  const h12 = h % 12 || 12;
  return `${String(h12).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`;
}

function parseIsoLocalMinutes(iso) {
  if (!iso || typeof iso !== 'string') return 0;
  const timePart = iso.split('T')[1];
  if (!timePart) return 0;
  const [h, m] = timePart.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function cacheKey(lat, lon) {
  return `${lat.toFixed(2)},${lon.toFixed(2)}`;
}

/* ------------------------------------------------------------------------------
 * Fetch Helper with Timeout & AbortController
 * ------------------------------------------------------------------------------ */
async function fetchJson(url, { signal, timeout = CONFIG.REQUEST_TIMEOUT_MS } = {}) {
  const timeoutCtrl = new AbortController();
  const timer = setTimeout(() => timeoutCtrl.abort(), timeout);

  const onParentAbort = () => timeoutCtrl.abort();
  if (signal) {
    if (signal.aborted) {
      clearTimeout(timer);
      throw new DOMException('Aborted', 'AbortError');
    }
    signal.addEventListener('abort', onParentAbort, { once: true });
  }

  try {
    const res = await fetch(url, { signal: timeoutCtrl.signal, cache: 'no-store' });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} (${res.statusText || 'Error'})`);
    }
    return await res.json();
  } finally {
    clearTimeout(timer);
    if (signal) signal.removeEventListener('abort', onParentAbort);
  }
}

/* ------------------------------------------------------------------------------
 * Toast Notifications & Status Pill
 * ------------------------------------------------------------------------------ */
function showToast(message, type = 'info', duration = 3600) {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `
    <span class="toast-dot" aria-hidden="true"></span>
    <span class="toast-message">${escapeHtml(message)}</span>
    <button type="button" class="toast-close" aria-label="Dismiss notification">&times;</button>
  `;

  let removed = false;
  const dismiss = () => {
    if (removed) return;
    removed = true;
    toast.classList.add('fade-out');
    toast.addEventListener('animationend', () => toast.remove(), { once: true });
    setTimeout(() => toast.remove(), 350);
  };

  toast.querySelector('.toast-close').addEventListener('click', dismiss);
  DOM.toastContainer.appendChild(toast);
  setTimeout(dismiss, duration);
}

function setSyncStatus(mode, label) {
  DOM.syncPill.classList.remove('is-offline', 'is-syncing');
  if (mode === 'offline') {
    DOM.syncPill.classList.add('is-offline');
    DOM.syncText.textContent = label || 'Offline Mode';
  } else if (mode === 'syncing') {
    DOM.syncPill.classList.add('is-syncing');
    DOM.syncText.textContent = label || 'Syncing Live…';
  } else {
    DOM.syncText.textContent = label || 'Live Telemetry';
  }
}

function toggleSyncBar(active) {
  DOM.syncBar.classList.toggle('active', Boolean(active));
  DOM.refreshBtn.classList.toggle('refreshing', Boolean(active));
}

/* ------------------------------------------------------------------------------
 * Live City Clock & Auto-Sync Countdown
 * ------------------------------------------------------------------------------ */
function updateLiveClock() {
  const now = new Date();
  const tz = AppState.currentLocation?.timezone;
  const validTz = tz && tz !== 'auto' ? tz : undefined;

  try {
    const timeFmt = new Intl.DateTimeFormat('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true,
      timeZone: validTz
    });
    const dateFmt = new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      timeZone: validTz
    });
    DOM.liveTime.textContent = timeFmt.format(now);
    DOM.liveDate.textContent = dateFmt.format(now);

    if (validTz) {
      const tzShort = new Intl.DateTimeFormat('en-US', {
        timeZone: validTz,
        timeZoneName: 'short'
      }).formatToParts(now).find(p => p.type === 'timeZoneName')?.value || validTz.split('/').pop().replace(/_/g, ' ');
      DOM.liveTz.textContent = tzShort;
    } else {
      DOM.liveTz.textContent = 'LOCAL';
    }
  } catch {
    DOM.liveTime.textContent = now.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: true });
    DOM.liveDate.textContent = now.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
    DOM.liveTz.textContent = 'LOCAL';
  }

  // Update next auto-sync countdown
  if (AppState.nextSyncAt > 0 && navigator.onLine) {
    const remSec = Math.max(0, Math.round((AppState.nextSyncAt - Date.now()) / 1000));
    const m = Math.floor(remSec / 60);
    const s = remSec % 60;
    DOM.nextSyncText.textContent = remSec > 0
      ? `Next sync ${m > 0 ? `${m}m ` : ''}${String(s).padStart(2, '0')}s`
      : 'Syncing now…';
  } else if (!navigator.onLine) {
    DOM.nextSyncText.textContent = 'Offline';
  }
}

/* ------------------------------------------------------------------------------
 * LocalStorage Persistence (Favorites, Recent, Unit, Last Location)
 * ------------------------------------------------------------------------------ */
function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* ignore storage quota errors */ }
}

function sameLocation(a, b) {
  if (!a || !b) return false;
  return (
    Math.abs(a.latitude - b.latitude) < 0.08 &&
    Math.abs(a.longitude - b.longitude) < 0.08
  ) || (
    a.name?.toLowerCase() === b.name?.toLowerCase() &&
    a.country?.toLowerCase() === b.country?.toLowerCase()
  );
}

function loadPreferences() {
  const savedUnit = readStorage(CONFIG.STORAGE_KEYS.UNIT, 'C');
  AppState.unit = savedUnit === 'F' ? 'F' : 'C';
  syncUnitButtons();

  AppState.recentCities = readStorage(CONFIG.STORAGE_KEYS.RECENT, []);
  AppState.favoriteCities = readStorage(CONFIG.STORAGE_KEYS.FAVORITES, []);
  renderLocationChips();
}

function saveRecentCity(loc) {
  if (!loc?.name) return;
  const clean = {
    name: loc.name,
    admin1: loc.admin1 || '',
    country: loc.country || '',
    country_code: loc.country_code || '',
    latitude: loc.latitude,
    longitude: loc.longitude,
    timezone: loc.timezone || 'auto',
    source: 'recent'
  };
  AppState.recentCities = [
    clean,
    ...AppState.recentCities.filter(c => !sameLocation(c, clean))
  ].slice(0, CONFIG.MAX_RECENT);

  writeStorage(CONFIG.STORAGE_KEYS.RECENT, AppState.recentCities);
  writeStorage(CONFIG.STORAGE_KEYS.LAST_LOCATION, clean);
  renderLocationChips();
}

function toggleFavoriteCurrent() {
  const loc = AppState.currentLocation;
  if (!loc) return;

  const exists = AppState.favoriteCities.some(c => sameLocation(c, loc));
  if (exists) {
    AppState.favoriteCities = AppState.favoriteCities.filter(c => !sameLocation(c, loc));
    showToast(`Removed ${loc.name} from pinned cities`, 'info', 2500);
  } else {
    const clean = {
      name: loc.name,
      admin1: loc.admin1 || '',
      country: loc.country || '',
      country_code: loc.country_code || '',
      latitude: loc.latitude,
      longitude: loc.longitude,
      timezone: loc.timezone || 'auto',
      source: 'favorite'
    };
    AppState.favoriteCities = [clean, ...AppState.favoriteCities].slice(0, CONFIG.MAX_FAVORITES);
    showToast(`Pinned ${loc.name} for quick access`, 'success', 2500);
  }

  writeStorage(CONFIG.STORAGE_KEYS.FAVORITES, AppState.favoriteCities);
  syncFavoriteButton();
  renderLocationChips();
}

function syncFavoriteButton() {
  const isFav = AppState.favoriteCities.some(c => sameLocation(c, AppState.currentLocation));
  DOM.favoriteBtn.classList.toggle('is-fav', isFav);
  DOM.favoriteBtn.setAttribute('aria-pressed', String(isFav));
  DOM.favoriteBtn.title = isFav ? 'Unpin this city' : 'Pin this city';
}

function renderLocationChips() {
  // Favorites
  DOM.favoritesChips.innerHTML = '';
  if (AppState.favoriteCities.length > 0) {
    DOM.favoritesBar.hidden = false;
    AppState.favoriteCities.forEach(city => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'fav-chip';
      btn.textContent = city.name;
      btn.title = `${city.name}${city.country ? ', ' + city.country : ''}`;
      btn.addEventListener('click', () => loadWeatherForLocation(city));
      DOM.favoritesChips.appendChild(btn);
    });
  } else {
    DOM.favoritesBar.hidden = true;
  }

  // Recent
  DOM.recentChips.innerHTML = '';
  if (AppState.recentCities.length > 0) {
    DOM.recentBar.hidden = false;
    AppState.recentCities.forEach(city => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'recent-chip';
      btn.textContent = city.country_code ? `${city.name} · ${city.country_code}` : city.name;
      btn.title = `${city.name}${city.country ? ', ' + city.country : ''}`;
      btn.addEventListener('click', () => loadWeatherForLocation(city));
      DOM.recentChips.appendChild(btn);
    });
  } else {
    DOM.recentBar.hidden = true;
  }
}

/* ------------------------------------------------------------------------------
 * Multi-Layer Real-Time Auto-Locate (GPS + Dual Reverse Geocode + IP Cascade)
 * ------------------------------------------------------------------------------ */
async function reverseGeocode(lat, lon) {
  // 1. Primary: BigDataCloud (fast, CORS-friendly, accurate city & country)
  try {
    const url = `${CONFIG.API.REV_BIGDATACLOUD}?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const data = await fetchJson(url, { timeout: 6000 });
    const city = data.city || data.locality || data.principalSubdivision;
    if (city || data.countryName) {
      return {
        name: city || 'Current Location',
        admin1: data.principalSubdivision && data.principalSubdivision !== city ? data.principalSubdivision : '',
        country: data.countryName || '',
        country_code: data.countryCode || ''
      };
    }
  } catch (err) {
    console.warn('BigDataCloud reverse geocode fallback:', err.message);
  }

  // 2. Fallback: OpenStreetMap Nominatim
  try {
    const url = `${CONFIG.API.REV_NOMINATIM}?format=json&lat=${lat}&lon=${lon}&accept-language=en`;
    const data = await fetchJson(url, { timeout: 6000 });
    const addr = data?.address || {};
    const city = addr.city || addr.town || addr.village || addr.municipality || addr.state_district || addr.county || addr.suburb;
    return {
      name: city || 'Current Location',
      admin1: addr.state || '',
      country: addr.country || '',
      country_code: (addr.country_code || '').toUpperCase()
    };
  } catch (err) {
    console.warn('Nominatim reverse geocode fallback:', err.message);
  }

  return { name: 'Current Location', admin1: '', country: '', country_code: '' };
}

async function detectLocationByIP() {
  // Provider 1: ipwho.is
  try {
    const d = await fetchJson(CONFIG.API.IP_PROVIDERS[0], { timeout: 5500 });
    if (d && d.success !== false && typeof d.latitude === 'number' && typeof d.longitude === 'number') {
      return {
        name: d.city || d.region || d.country,
        admin1: d.region || '',
        country: d.country || '',
        country_code: d.country_code || '',
        latitude: d.latitude,
        longitude: d.longitude,
        timezone: d.timezone?.id || 'auto',
        source: 'ip'
      };
    }
  } catch (err) {
    console.warn('IP provider 1 failed:', err.message);
  }

  // Provider 2: geojs.io
  try {
    const d = await fetchJson(CONFIG.API.IP_PROVIDERS[1], { timeout: 5500 });
    const lat = Number(d?.latitude);
    const lon = Number(d?.longitude);
    if (d && !Number.isNaN(lat) && !Number.isNaN(lon)) {
      return {
        name: d.city || d.region || d.country,
        admin1: d.region || '',
        country: d.country || '',
        country_code: d.country_code || '',
        latitude: lat,
        longitude: lon,
        timezone: d.timezone || 'auto',
        source: 'ip'
      };
    }
  } catch (err) {
    console.warn('IP provider 2 failed:', err.message);
  }

  // Provider 3: ipapi.co
  try {
    const d = await fetchJson(CONFIG.API.IP_PROVIDERS[2], { timeout: 5500 });
    if (d && typeof d.latitude === 'number' && typeof d.longitude === 'number') {
      return {
        name: d.city || d.region || d.country_name,
        admin1: d.region || '',
        country: d.country_name || '',
        country_code: d.country_code || '',
        latitude: d.latitude,
        longitude: d.longitude,
        timezone: d.timezone || 'auto',
        source: 'ip'
      };
    }
  } catch (err) {
    console.warn('IP provider 3 failed:', err.message);
  }

  return null;
}

function getBrowserGPS({ highAccuracy = true, timeout = 10000 } = {}) {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error('Geolocation is not supported by your browser.'));
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: highAccuracy,
      timeout,
      maximumAge: 180000
    });
  });
}

async function locateByGPSAndLoad({ silentFallback = false } = {}) {
  if (!AppState.hasLoadedOnce) {
    DOM.loadingText.textContent = 'Pinpointing your live GPS city & country…';
  }
  toggleSyncBar(true);
  setSyncStatus('syncing', 'Locating GPS…');

  try {
    const pos = await getBrowserGPS({ highAccuracy: true, timeout: 10000 });
    const { latitude, longitude } = pos.coords;
    const place = await reverseGeocode(latitude, longitude);
    const location = {
      ...place,
      latitude,
      longitude,
      timezone: 'auto',
      source: 'gps'
    };
    await loadWeatherForLocation(location, { forceRefresh: true });
    showToast(
      `Located: ${location.name}${location.country ? ', ' + location.country : ''}`,
      'success',
      3200
    );
  } catch (err) {
    const code = err?.code;
    if (silentFallback) {
      const ipLoc = await detectLocationByIP();
      if (ipLoc) {
        await loadWeatherForLocation(ipLoc);
        return;
      }
    }

    let msg = 'GPS unavailable — using network auto-location.';
    if (code === 1) msg = 'GPS permission denied — falling back to IP city detection.';
    else if (code === 3) msg = 'GPS timed out — falling back to IP city detection.';

    const ipLoc = await detectLocationByIP();
    if (ipLoc) {
      showToast(msg, 'warning', 3800);
      await loadWeatherForLocation(ipLoc);
    } else if (!AppState.hasLoadedOnce) {
      const fallback = readStorage(CONFIG.STORAGE_KEYS.LAST_LOCATION, CONFIG.FALLBACK_CITY);
      showToast('Could not detect location automatically. Showing saved city.', 'warning', 4000);
      await loadWeatherForLocation(fallback);
    } else {
      showToast('Unable to detect your location. Please search manually.', 'warning', 4000);
      setSyncStatus(navigator.onLine ? 'live' : 'offline');
      toggleSyncBar(false);
    }
  }
}

async function autoLocateOnStartup() {
  DOM.loadingText.textContent = 'Auto-locating your real-time city & country…';

  // If browser geolocation permission is already granted, use accurate GPS immediately
  let gpsPermissionState = 'prompt';
  try {
    if (navigator.permissions?.query) {
      const perm = await navigator.permissions.query({ name: 'geolocation' });
      gpsPermissionState = perm.state;
    }
  } catch { /* Safari / older browsers */ }

  if (gpsPermissionState === 'granted') {
    await locateByGPSAndLoad({ silentFallback: true });
    return;
  }

  // Fast, zero-prompt IP auto-location so user sees their real city & country instantly
  const ipLoc = await detectLocationByIP();
  if (ipLoc) {
    await loadWeatherForLocation(ipLoc);
    return;
  }

  // Final fallback: last known saved location or default
  const lastLoc = readStorage(CONFIG.STORAGE_KEYS.LAST_LOCATION, null);
  await loadWeatherForLocation(lastLoc || CONFIG.FALLBACK_CITY);
}

/* ------------------------------------------------------------------------------
 * Open-Meteo Forecast, Air Quality & Geocoding APIs
 * ------------------------------------------------------------------------------ */
async function geocodeSearch(query, signal) {
  const url = `${CONFIG.API.GEOCODING}?name=${encodeURIComponent(query.trim())}&count=6&language=en&format=json`;
  const data = await fetchJson(url, { signal });
  if (!data?.results?.length) {
    throw new Error(`No cities matched "${query.trim()}". Try checking the spelling.`);
  }
  return data.results;
}

async function fetchWeatherAndAQI(lat, lon, timezone = 'auto', signal) {
  const currentParams = [
    'temperature_2m', 'relative_humidity_2m', 'apparent_temperature', 'is_day',
    'precipitation', 'weather_code', 'cloud_cover', 'surface_pressure',
    'wind_speed_10m', 'wind_direction_10m', 'wind_gusts_10m', 'dew_point_2m'
  ].join(',');

  const hourlyParams = [
    'temperature_2m', 'relative_humidity_2m', 'precipitation_probability',
    'weather_code', 'is_day', 'visibility', 'uv_index', 'wind_speed_10m'
  ].join(',');

  const dailyParams = [
    'weather_code', 'temperature_2m_max', 'temperature_2m_min',
    'sunrise', 'sunset', 'uv_index_max', 'precipitation_sum',
    'precipitation_probability_max', 'wind_speed_10m_max'
  ].join(',');

  const weatherUrl = `${CONFIG.API.WEATHER}?latitude=${lat}&longitude=${lon}&current=${currentParams}&hourly=${hourlyParams}&daily=${dailyParams}&timezone=${encodeURIComponent(timezone)}&forecast_days=7`;
  const aqiUrl = `${CONFIG.API.AIR_QUALITY}?latitude=${lat}&longitude=${lon}&current=us_aqi,pm10,pm2_5,ozone,nitrogen_dioxide&timezone=${encodeURIComponent(timezone)}`;

  const [weatherRes, aqiRes] = await Promise.allSettled([
    fetchJson(weatherUrl, { signal }),
    fetchJson(aqiUrl, { signal, timeout: 7000 })
  ]);

  if (weatherRes.status === 'rejected') {
    throw weatherRes.reason;
  }

  const weather = weatherRes.value;
  if (!weather?.current || !weather?.hourly || !weather?.daily) {
    throw new Error('Incomplete forecast payload received.');
  }

  return {
    weather,
    aqi: aqiRes.status === 'fulfilled' ? aqiRes.value : null
  };
}

/* ------------------------------------------------------------------------------
 * Primary Coordinator: Load & Sync Weather
 * ------------------------------------------------------------------------------ */
async function loadWeatherForLocation(location, { forceRefresh = false, silent = false } = {}) {
  if (!location || typeof location.latitude !== 'number' || typeof location.longitude !== 'number') {
    return;
  }

  // Cancel any in-flight request to avoid race conditions
  if (AppState.activeFetchController) {
    AppState.activeFetchController.abort();
  }
  const controller = new AbortController();
  AppState.activeFetchController = controller;

  const key = cacheKey(location.latitude, location.longitude);
  const cached = AppState.cache.get(key);

  if (!forceRefresh && cached && Date.now() - cached.timestamp < CONFIG.CACHE_TTL_MS) {
    applyPayload(location, cached.weather, cached.aqi, cached.timestamp);
    return;
  }

  AppState.isSyncing = true;
  toggleSyncBar(true);
  if (!silent) {
    setSyncStatus('syncing', 'Syncing Live…');
  }
  if (!AppState.hasLoadedOnce) {
    DOM.loadingSkeleton.hidden = false;
    DOM.dashboard.hidden = true;
    DOM.errorCard.hidden = true;
    DOM.loadingText.textContent = `Fetching live weather for ${location.name}…`;
  }

  try {
    const { weather, aqi } = await fetchWeatherAndAQI(
      location.latitude,
      location.longitude,
      location.timezone || 'auto',
      controller.signal
    );

    // Enrich timezone from authoritative Open-Meteo response
    const enrichedLoc = {
      ...location,
      timezone: weather.timezone || location.timezone || 'auto'
    };

    const now = Date.now();
    AppState.cache.set(key, { weather, aqi, timestamp: now });

    applyPayload(enrichedLoc, weather, aqi, now);

    if (!silent && location.source !== 'auto-sync') {
      saveRecentCity(enrichedLoc);
    }

    if (silent) {
      setSyncStatus('live', 'Live Telemetry');
    }
  } catch (err) {
    if (err.name === 'AbortError') return;
    console.error('Weather fetch failed:', err);

    if (!AppState.hasLoadedOnce) {
      DOM.loadingSkeleton.hidden = true;
      DOM.dashboard.hidden = true;
      DOM.errorCard.hidden = false;
      DOM.errorTitle.textContent = 'Unable to Load Weather';
      DOM.errorMessage.textContent = navigator.onLine
        ? (err.message || 'Please check your connection and try again.')
        : 'You appear to be offline. Reconnect to load live weather data.';
      DOM.errorRetryBtn.onclick = () => loadWeatherForLocation(location, { forceRefresh: true });
    } else if (!silent) {
      showToast(`Sync failed: ${err.message}`, 'error');
    }

    setSyncStatus(navigator.onLine ? 'live' : 'offline');
  } finally {
    if (AppState.activeFetchController === controller) {
      AppState.activeFetchController = null;
      AppState.isSyncing = false;
      toggleSyncBar(false);
    }
  }
}

function applyPayload(location, weather, aqi, timestamp) {
  AppState.currentLocation = location;
  AppState.weatherData = weather;
  AppState.aqiData = aqi;
  AppState.lastUpdatedAt = timestamp;
  AppState.nextSyncAt = timestamp + CONFIG.AUTO_SYNC_INTERVAL_MS;
  AppState.hasLoadedOnce = true;

  DOM.loadingSkeleton.hidden = true;
  DOM.errorCard.hidden = true;
  DOM.dashboard.hidden = false;

  setSyncStatus(navigator.onLine ? 'live' : 'offline');
  syncFavoriteButton();
  renderAll();
  updateLiveClock();
  scheduleAutoSync();
}

function scheduleAutoSync() {
  clearInterval(AppState.autoSyncTimer);
  AppState.autoSyncTimer = setInterval(() => {
    if (!navigator.onLine || !AppState.currentLocation || document.hidden) return;
    loadWeatherForLocation(AppState.currentLocation, { forceRefresh: true, silent: true });
  }, CONFIG.AUTO_SYNC_INTERVAL_MS);
}

async function searchCityByName(rawQuery) {
  const query = (rawQuery || '').trim();
  if (!query) {
    showToast('Please enter a city name to search.', 'warning');
    DOM.cityInput.focus();
    return;
  }

  toggleSyncBar(true);
  DOM.searchBtn.disabled = true;
  setSyncStatus('syncing', 'Searching…');

  try {
    const results = await geocodeSearch(query);
    const top = results[0];
    DOM.searchSuggestions.hidden = true;
    DOM.cityInput.value = '';
    DOM.clearSearchBtn.hidden = true;

    await loadWeatherForLocation({
      name: top.name,
      admin1: top.admin1 || '',
      country: top.country || '',
      country_code: top.country_code || '',
      latitude: top.latitude,
      longitude: top.longitude,
      timezone: top.timezone || 'auto',
      source: 'search'
    });
    showToast(`Showing live weather for ${top.name}${top.country ? ', ' + top.country : ''}`, 'success', 2800);
  } catch (err) {
    showToast(err.message || 'City search failed.', 'error', 4000);
    setSyncStatus(navigator.onLine ? 'live' : 'offline');
  } finally {
    DOM.searchBtn.disabled = false;
    toggleSyncBar(false);
  }
}

/* ------------------------------------------------------------------------------
 * Rendering Pipeline
 * ------------------------------------------------------------------------------ */
function getCurrentHourIndex(weather) {
  const currentIso = weather.current?.time || '';
  const hourPrefix = currentIso.slice(0, 13); // "YYYY-MM-DDTHH"
  if (hourPrefix) {
    const idx = weather.hourly.time.findIndex(t => t.startsWith(hourPrefix));
    if (idx >= 0) return idx;
  }
  return 0;
}

function renderAll() {
  if (!AppState.weatherData || !AppState.currentLocation) return;
  const w = AppState.weatherData;
  const loc = AppState.currentLocation;
  const hourIdx = getCurrentHourIndex(w);

  renderHero(w, loc, hourIdx);
  renderMetrics(w, AppState.aqiData, hourIdx);
  renderHourly(w.hourly, hourIdx);
  renderDaily(w.daily);
}

function renderHero(w, loc, hourIdx) {
  const cur = w.current;
  const daily = w.daily;
  const info = getWeatherInfo(cur.weather_code, cur.is_day);

  // Apply dynamic theme & canvas FX
  document.body.setAttribute('data-weather-theme', info.theme);
  if (AppState.fxController) {
    AppState.fxController.setMode(info.fx);
  }

  // Location & source badge
  DOM.cityName.textContent = loc.name;
  const regionStr = [loc.admin1, loc.country].filter(Boolean).join(', ');
  DOM.countryName.textContent = regionStr || 'Global Location';

  if (loc.source === 'gps') {
    DOM.sourceBadge.hidden = false;
    DOM.sourceBadge.textContent = 'GPS · Auto-Located';
  } else if (loc.source === 'ip') {
    DOM.sourceBadge.hidden = false;
    DOM.sourceBadge.textContent = 'IP · Auto-Located';
  } else {
    DOM.sourceBadge.hidden = true;
  }

  // Day/Night badge
  const isDay = Boolean(cur.is_day);
  DOM.dayNightBadge.className = `badge ${isDay ? 'day-badge' : 'night-badge'}`;
  DOM.dayNightText.textContent = isDay ? 'Daytime' : 'Nighttime';

  // Primary Weather & Temperature
  DOM.weatherIcon.src = info.icon;
  DOM.weatherIcon.alt = info.desc;
  DOM.currentTemp.textContent = fmtTemp(cur.temperature_2m, false);
  DOM.currentTempUnit.textContent = `°${AppState.unit}`;
  DOM.condition.textContent = info.desc;
  DOM.feelsLike.textContent = fmtTemp(cur.apparent_temperature, true);
  DOM.heroHigh.textContent = fmtTemp(daily.temperature_2m_max?.[0], true);
  DOM.heroLow.textContent = fmtTemp(daily.temperature_2m_min?.[0], true);

  // Coordinates & timestamp
  const latStr = `${Math.abs(loc.latitude).toFixed(2)}° ${loc.latitude >= 0 ? 'N' : 'S'}`;
  const lonStr = `${Math.abs(loc.longitude).toFixed(2)}° ${loc.longitude >= 0 ? 'E' : 'W'}`;
  DOM.coordsText.textContent = `${latStr}, ${lonStr}`;
  DOM.lastUpdated.textContent = new Date(AppState.lastUpdatedAt).toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: true
  });

  // Smart Weather Insight
  DOM.insightText.textContent = buildWeatherInsight(w, AppState.aqiData, hourIdx);
}

function buildWeatherInsight(w, aqi, hourIdx) {
  const cur = w.current;
  const maxRainNext6 = Math.max(...(w.hourly.precipitation_probability?.slice(hourIdx, hourIdx + 6) || [0]));
  const uvNow = w.hourly.uv_index?.[hourIdx] ?? 0;
  const usAqi = aqi?.current?.us_aqi ?? null;
  const tips = [];

  if (cur.weather_code >= 95) {
    tips.push('Active thunderstorm nearby — stay indoors and avoid open areas.');
  } else if (cur.precipitation > 0 || maxRainNext6 >= 60) {
    tips.push(`Rain likely (${maxRainNext6}% chance soon) — carry an umbrella.`);
  }

  if (usAqi !== null && usAqi > 150) {
    tips.push('Poor air quality — limit prolonged outdoor exertion.');
  } else if (uvNow >= 7) {
    tips.push('Strong UV radiation — wear SPF 30+ sunscreen and sunglasses.');
  }

  if (cur.wind_gusts_10m >= 40) {
    tips.push(`Strong wind gusts up to ${fmtWind(cur.wind_gusts_10m).num} ${fmtWind(cur.wind_gusts_10m).unit}.`);
  }

  if (tips.length === 0) {
    if (cur.temperature_2m >= 35) tips.push('High heat conditions — stay hydrated and seek shade during peak afternoon.');
    else if (cur.temperature_2m <= 5) tips.push('Chilly temperatures — dress in warm layers when heading out.');
    else if (cur.is_day) tips.push('Comfortable conditions right now — ideal for outdoor plans and travel.');
    else tips.push('Calm overnight conditions ahead with steady temperatures.');
  }

  return tips.slice(0, 2).join(' ');
}

function renderMetrics(w, aqi, hourIdx) {
  const cur = w.current;
  const daily = w.daily;
  const hourly = w.hourly;

  // Humidity & Dew Point
  const hum = Math.round(cur.relative_humidity_2m ?? 0);
  DOM.humidity.textContent = `${hum}%`;
  DOM.humidityBar.style.width = `${Math.max(0, Math.min(100, hum))}%`;
  DOM.dewpoint.textContent = `Dew point: ${fmtTemp(cur.dew_point_2m, true)}`;

  const humMeta = hum < 30 ? ['Dry', 'status-moderate'] : hum <= 65 ? ['Comfort', 'status-good'] : ['Humid', 'status-high'];
  DOM.humidityStatus.textContent = humMeta[0];
  DOM.humidityStatus.className = `status-chip ${humMeta[1]}`;

  // Wind & Compass
  const ws = fmtWind(cur.wind_speed_10m);
  const wg = fmtWind(cur.wind_gusts_10m);
  const deg = cur.wind_direction_10m ?? 0;
  DOM.windSpeed.innerHTML = `${ws.num} <small>${ws.unit}</small>`;
  DOM.windDir.textContent = `From ${getWindCardinal(deg)} (${Math.round(deg)}°)`;
  DOM.windGust.textContent = `Gusts: ${wg.num} ${wg.unit}`;
  DOM.compassArrow.style.transform = `rotate(${deg}deg)`;

  // Air Quality (AQI)
  const usAqi = aqi?.current?.us_aqi;
  if (typeof usAqi === 'number') {
    DOM.aqi.textContent = Math.round(usAqi);
    const pct = Math.max(2, Math.min(98, (usAqi / 300) * 100));
    DOM.aqiMarker.style.left = `${pct}%`;

    let label = 'Good', cls = 'status-good';
    if (usAqi > 200) { label = 'Very Poor'; cls = 'status-danger'; }
    else if (usAqi > 150) { label = 'Unhealthy'; cls = 'status-danger'; }
    else if (usAqi > 100) { label = 'Sensitive'; cls = 'status-high'; }
    else if (usAqi > 50) { label = 'Moderate'; cls = 'status-moderate'; }

    DOM.aqiBadge.textContent = label;
    DOM.aqiBadge.className = `status-chip ${cls}`;

    const pm25 = aqi.current.pm2_5;
    const pm10 = aqi.current.pm10;
    DOM.pmSummary.textContent = `PM2.5: ${pm25 != null ? pm25.toFixed(1) : '—'} · PM10: ${pm10 != null ? pm10.toFixed(1) : '—'} µg/m³`;
  } else {
    DOM.aqi.textContent = '—';
    DOM.aqiBadge.textContent = 'N/A';
    DOM.aqiBadge.className = 'status-chip';
    DOM.aqiMarker.style.left = '0%';
    DOM.pmSummary.textContent = 'Air quality temporarily unavailable';
  }

  // UV Index
  const uvNow = hourly.uv_index?.[hourIdx] ?? 0;
  const uvMax = daily.uv_index_max?.[0] ?? uvNow;
  DOM.uv.textContent = uvNow.toFixed(1);
  DOM.uvMarker.style.left = `${Math.max(2, Math.min(98, (uvNow / 12) * 100))}%`;
  let uvLabel = 'Low', uvCls = 'status-good', uvAdvice = 'Minimal protection needed';
  if (uvNow >= 11) { uvLabel = 'Extreme'; uvCls = 'status-danger'; uvAdvice = 'Avoid direct midday sun'; }
  else if (uvNow >= 8) { uvLabel = 'Very High'; uvCls = 'status-danger'; uvAdvice = 'SPF 50+ & shade advised'; }
  else if (uvNow >= 6) { uvLabel = 'High'; uvCls = 'status-high'; uvAdvice = 'Wear sunscreen & hat'; }
  else if (uvNow >= 3) { uvLabel = 'Moderate'; uvCls = 'status-moderate'; uvAdvice = 'Sunglasses recommended'; }
  DOM.uvBadge.textContent = uvLabel;
  DOM.uvBadge.className = `status-chip ${uvCls}`;
  DOM.uvTip.textContent = `${uvAdvice} · Max ${uvMax.toFixed(1)}`;

  // Daylight Sun Arc
  renderSunArc(daily.sunrise?.[0], daily.sunset?.[0], cur.time);

  // Secondary Strip
  const precipMm = cur.precipitation ?? 0;
  const maxRainToday = daily.precipitation_probability_max?.[0] ?? 0;
  DOM.precip.textContent = `${precipMm.toFixed(1)} mm`;
  DOM.precipBadge.textContent = precipMm > 0 ? 'Active rainfall' : `${maxRainToday}% peak chance today`;

  const pressure = cur.surface_pressure;
  DOM.pressure.textContent = pressure != null ? `${Math.round(pressure)} hPa` : '-- hPa';
  DOM.pressureStatus.textContent = pressure > 1020 ? 'High pressure · Stable' : pressure < 1005 ? 'Low pressure · Unsettled' : 'Normal atmospheric';

  const visMeters = hourly.visibility?.[hourIdx];
  DOM.visibility.textContent = fmtVisibility(visMeters);
  const visKm = (visMeters ?? 0) / 1000;
  DOM.visibilityStatus.textContent = visMeters == null ? '—' : visKm >= 10 ? 'Crystal clear view' : visKm >= 4 ? 'Moderate haze' : 'Low visibility';

  const cloud = Math.round(cur.cloud_cover ?? 0);
  DOM.cloud.textContent = `${cloud}%`;
  DOM.cloudStatus.textContent = cloud < 20 ? 'Mostly clear sky' : cloud < 60 ? 'Scattered clouds' : cloud < 85 ? 'Mostly cloudy' : 'Overcast blanket';
}

function renderSunArc(sunriseIso, sunsetIso, currentIso) {
  DOM.sunrise.textContent = fmtIsoTime12(sunriseIso);
  DOM.sunset.textContent = fmtIsoTime12(sunsetIso);

  const srMin = parseIsoLocalMinutes(sunriseIso);
  const ssMin = parseIsoLocalMinutes(sunsetIso);
  const nowMin = parseIsoLocalMinutes(currentIso);

  const totalMin = Math.max(1, ssMin - srMin);
  const durH = Math.floor(totalMin / 60);
  const durM = totalMin % 60;
  DOM.daylightDuration.textContent = `${durH}h ${durM}m daylight`;

  const ratio = Math.max(0, Math.min(1, (nowMin - srMin) / totalMin));
  const isDay = nowMin >= srMin && nowMin <= ssMin;

  if (isDay) {
    const rem = ssMin - nowMin;
    DOM.sunPhase.textContent = `${Math.floor(rem / 60)}h ${rem % 60}m until sunset`;
  } else if (nowMin < srMin) {
    const rem = srMin - nowMin;
    DOM.sunPhase.textContent = `Sunrise in ${Math.floor(rem / 60)}h ${rem % 60}m`;
  } else {
    DOM.sunPhase.textContent = 'After sunset · Night cycle';
  }

  // Elliptical arc math matching SVG viewBox="0 0 360 96", center (180, 80), rx=148, ry=64
  const cx = 180, cy = 80, rx = 148, ry = 64;
  const angle = Math.PI - ratio * Math.PI; // PI (left) -> 0 (right)
  const sx = cx + rx * Math.cos(angle);
  const sy = cy - ry * Math.sin(angle);

  if (ratio > 0) {
    DOM.sunArcProgress.setAttribute('d', `M 32 80 A ${rx} ${ry} 0 0 1 ${sx.toFixed(1)} ${sy.toFixed(1)}`);
    DOM.sunArcProgress.style.opacity = '1';
  } else {
    DOM.sunArcProgress.style.opacity = '0';
  }

  DOM.sunGlowDot.setAttribute('cx', sx.toFixed(1));
  DOM.sunGlowDot.setAttribute('cy', sy.toFixed(1));
  DOM.sunGlowDot.style.opacity = isDay ? '1' : '0.35';
  DOM.sunPosDot.setAttribute('cx', sx.toFixed(1));
  DOM.sunPosDot.setAttribute('cy', sy.toFixed(1));
  DOM.sunPosDot.style.fill = isDay ? '#fde047' : '#818cf8';
}

/* ------------------------------------------------------------------------------
 * Hourly Forecast Cards + Native Smooth SVG Temperature Trend Curve
 * ------------------------------------------------------------------------------ */
function renderHourly(hourly, startIdx) {
  const count = Math.min(24, hourly.time.length - startIdx);
  const temps = [];
  const labels = [];

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < count; i++) {
    const idx = startIdx + i;
    const tIso = hourly.time[idx];
    const tempC = hourly.temperature_2m[idx];
    const rainProb = hourly.precipitation_probability?.[idx] ?? 0;
    const info = getWeatherInfo(hourly.weather_code[idx], hourly.is_day[idx]);

    const h = Number((tIso.split('T')[1] || '00:00').split(':')[0]);
    const label = i === 0 ? 'Now' : `${h % 12 || 12}${h >= 12 ? 'p' : 'a'}`;
    const cardLabel = i === 0 ? 'Now' : `${h % 12 || 12} ${h >= 12 ? 'PM' : 'AM'}`;

    temps.push(convertTemp(tempC) ?? 0);
    labels.push(label);

    const card = document.createElement('div');
    card.className = `hourly-card ${i === 0 ? 'active-hour' : ''}`;
    card.innerHTML = `
      <span class="hourly-time">${cardLabel}</span>
      <img src="${info.icon}" alt="${escapeHtml(info.desc)}" class="hourly-icon" title="${escapeHtml(info.desc)}">
      <span class="hourly-temp">${fmtTemp(tempC, true)}</span>
      <span class="hourly-rain ${rainProb === 0 ? 'is-dry' : ''}">${rainProb > 0 ? `💧 ${rainProb}%` : '—'}</span>
    `;
    fragment.appendChild(card);
  }

  DOM.hourlyTrack.innerHTML = '';
  DOM.hourlyTrack.appendChild(fragment);
  DOM.hourlyTrack.scrollLeft = 0;

  renderHourlyChart(temps, labels);
}

function renderHourlyChart(temps, labels) {
  if (temps.length < 2) {
    DOM.hourlyChartWrap.innerHTML = '';
    return;
  }

  const W = Math.max(320, Math.round(DOM.hourlyChartWrap.clientWidth - 20) || 1000);
  const H = 96;
  const padX = 24, padTop = 26, padBot = 20;
  const minT = Math.min(...temps);
  const maxT = Math.max(...temps);
  const range = Math.max(1, maxT - minT);

  const pts = temps.map((t, i) => {
    const x = padX + (i / (temps.length - 1)) * (W - padX * 2);
    const y = padTop + (1 - (t - minT) / range) * (H - padTop - padBot);
    return { x, y, t, label: labels[i] };
  });

  // Smooth cubic Bezier path
  let linePath = `M ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const midX = (prev.x + curr.x) / 2;
    linePath += ` C ${midX.toFixed(1)} ${prev.y.toFixed(1)}, ${midX.toFixed(1)} ${curr.y.toFixed(1)}, ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
  }

  const areaPath = `${linePath} L ${pts[pts.length - 1].x.toFixed(1)} ${H} L ${pts[0].x.toFixed(1)} ${H} Z`;

  // Adaptive step so labels never collide on mobile
  const step = W < 460 ? 6 : W < 700 ? 4 : 3;
  const markers = pts.map((p, i) => {
    if (i % step !== 0 && i !== pts.length - 1) return '';
    return `
      <circle cx="${p.x.toFixed(1)}" cy="${p.y.toFixed(1)}" r="${i === 0 ? 4.5 : 3}" fill="${i === 0 ? '#fde047' : '#38bdf8'}" stroke="#0b1930" stroke-width="1.5"/>
      <text x="${p.x.toFixed(1)}" y="${(p.y - 10).toFixed(1)}" text-anchor="middle" fill="#f8fafc" font-size="11" font-weight="600" font-family="Outfit, Inter, sans-serif">${Math.round(p.t)}°</text>
      <text x="${p.x.toFixed(1)}" y="${H - 4}" text-anchor="middle" fill="#94a3b8" font-size="10" font-family="Inter, sans-serif">${escapeHtml(p.label)}</text>
    `;
  }).join('');

  DOM.hourlyChartWrap.innerHTML = `
    <svg class="hourly-chart-svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">
      <defs>
        <linearGradient id="tempLineGrad" x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="50%" stop-color="#fde047"/>
          <stop offset="100%" stop-color="#fb923c"/>
        </linearGradient>
        <linearGradient id="tempAreaGrad" x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8" stop-opacity="0.28"/>
          <stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/>
        </linearGradient>
      </defs>
      <path d="${areaPath}" fill="url(#tempAreaGrad)"/>
      <path d="${linePath}" fill="none" stroke="url(#tempLineGrad)" stroke-width="2.5" stroke-linecap="round"/>
      ${markers}
    </svg>
  `;
}

/* ------------------------------------------------------------------------------
 * 7-Day Extended Expandable Forecast
 * ------------------------------------------------------------------------------ */
function renderDaily(daily) {
  const days = Math.min(7, daily.time.length);
  const mins = daily.temperature_2m_min.slice(0, days);
  const maxs = daily.temperature_2m_max.slice(0, days);
  const wMin = Math.min(...mins);
  const wMax = Math.max(...maxs);
  const wRange = Math.max(1, wMax - wMin);

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < days; i++) {
    const [y, m, d] = daily.time[i].split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    const dayName = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : dt.toLocaleDateString('en-US', { weekday: 'short' });
    const dateLabel = dt.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    const info = getWeatherInfo(daily.weather_code[i], 1);
    const rainProb = daily.precipitation_probability_max?.[i] ?? 0;
    const rainSum = daily.precipitation_sum?.[i] ?? 0;
    const uvMax = daily.uv_index_max?.[i] ?? 0;
    const windMax = fmtWind(daily.wind_speed_10m_max?.[i]);

    const leftPct = Math.max(0, Math.min(100, ((mins[i] - wMin) / wRange) * 100));
    const rightPct = Math.max(0, Math.min(100, ((maxs[i] - wMin) / wRange) * 100));
    const widthPct = Math.max(10, rightPct - leftPct);

    const item = document.createElement('div');
    item.className = `daily-item ${i === 0 ? 'is-today' : ''}`;
    item.setAttribute('role', 'listitem');
    item.innerHTML = `
      <button type="button" class="daily-row-btn" aria-expanded="false">
        <div class="daily-day-group">
          <span class="daily-day-name">${dayName}</span>
          <span class="daily-date">${dateLabel}</span>
        </div>
        <div class="daily-condition-group">
          <img src="${info.icon}" alt="${escapeHtml(info.desc)}" class="daily-condition-icon">
          <span class="daily-condition-text">${escapeHtml(info.desc)}</span>
        </div>
        <span class="daily-precip-pill ${rainProb === 0 ? 'is-zero' : ''}">${rainProb > 0 ? `💧 ${rainProb}%` : 'Dry'}</span>
        <div class="daily-bar-container" aria-hidden="true">
          <div class="daily-temp-bar-bg">
            <div class="daily-temp-bar-fill" style="left:${leftPct.toFixed(1)}%;width:${widthPct.toFixed(1)}%;"></div>
          </div>
        </div>
        <div class="daily-temps">
          <span class="daily-min">${fmtTemp(mins[i], true)}</span>
          <span class="daily-max">${fmtTemp(maxs[i], true)}</span>
        </div>
        <svg class="daily-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
      </button>
      <div class="daily-detail-drawer" hidden>
        <div class="daily-detail-cell"><span>Peak UV</span><strong>${uvMax.toFixed(1)}</strong></div>
        <div class="daily-detail-cell"><span>Max Wind</span><strong>${windMax.num} ${windMax.unit}</strong></div>
        <div class="daily-detail-cell"><span>Total Rain</span><strong>${rainSum.toFixed(1)} mm</strong></div>
        <div class="daily-detail-cell"><span>Sun Cycle</span><strong>${fmtIsoTime12(daily.sunrise?.[i])} – ${fmtIsoTime12(daily.sunset?.[i])}</strong></div>
      </div>
    `;

    const btn = item.querySelector('.daily-row-btn');
    const drawer = item.querySelector('.daily-detail-drawer');
    btn.addEventListener('click', () => {
      const open = item.classList.toggle('expanded');
      drawer.hidden = !open;
      btn.setAttribute('aria-expanded', String(open));
    });

    fragment.appendChild(item);
  }

  DOM.dailyTrack.innerHTML = '';
  DOM.dailyTrack.appendChild(fragment);
}

/* ------------------------------------------------------------------------------
 * Autocomplete Search Suggestions
 * ------------------------------------------------------------------------------ */
async function fetchSuggestions(query) {
  const q = query.trim();
  if (q.length < 2) {
    DOM.searchSuggestions.hidden = true;
    DOM.searchSuggestions.innerHTML = '';
    return;
  }

  if (AppState.suggestController) AppState.suggestController.abort();
  const ctrl = new AbortController();
  AppState.suggestController = ctrl;

  try {
    const results = await geocodeSearch(q, ctrl.signal);
    DOM.searchSuggestions.innerHTML = '';
    AppState.selectedSuggestionIndex = -1;

    results.forEach((city, idx) => {
      const li = document.createElement('li');
      li.className = 'suggestion-item';
      li.setAttribute('role', 'option');
      li.id = `suggestion-${idx}`;
      const region = [city.admin1, city.country].filter(Boolean).join(', ');
      li.innerHTML = `
        <div class="suggestion-main">
          <svg class="suggestion-pin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
            <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>
          </svg>
          <div class="suggestion-text">
            <span class="suggestion-city">${escapeHtml(city.name)}</span>
            <span class="suggestion-region">${escapeHtml(region || 'Global')}</span>
          </div>
        </div>
        <div class="suggestion-meta">
          ${city.country_code ? `<span class="suggestion-country-badge">${escapeHtml(city.country_code)}</span>` : ''}
        </div>
      `;
      li.addEventListener('click', () => {
        DOM.searchSuggestions.hidden = true;
        DOM.cityInput.value = '';
        DOM.clearSearchBtn.hidden = true;
        loadWeatherForLocation({
          name: city.name,
          admin1: city.admin1 || '',
          country: city.country || '',
          country_code: city.country_code || '',
          latitude: city.latitude,
          longitude: city.longitude,
          timezone: city.timezone || 'auto',
          source: 'search'
        });
      });
      DOM.searchSuggestions.appendChild(li);
    });
    DOM.searchSuggestions.hidden = false;
  } catch (err) {
    if (err.name !== 'AbortError') {
      DOM.searchSuggestions.hidden = true;
    }
  }
}

/* ------------------------------------------------------------------------------
 * Unit Switching
 * ------------------------------------------------------------------------------ */
function syncUnitButtons() {
  const isC = AppState.unit === 'C';
  DOM.unitCBtn.classList.toggle('active', isC);
  DOM.unitCBtn.setAttribute('aria-checked', String(isC));
  DOM.unitFBtn.classList.toggle('active', !isC);
  DOM.unitFBtn.setAttribute('aria-checked', String(!isC));
}

function setUnit(unit) {
  if (unit === AppState.unit) return;
  AppState.unit = unit;
  writeStorage(CONFIG.STORAGE_KEYS.UNIT, unit);
  syncUnitButtons();
  renderAll();
}

/* ------------------------------------------------------------------------------
 * Subtle Hardware-Accelerated Atmospheric Canvas FX
 * ------------------------------------------------------------------------------ */
function initWeatherFX() {
  const canvas = DOM.fxCanvas;
  if (!canvas || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return null;

  const ctx = canvas.getContext('2d');
  let mode = 'none';
  let particles = [];
  let rafId = null;

  function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
  resize();
  window.addEventListener('resize', resize, { passive: true });

  function buildParticles(nextMode) {
    const w = canvas.width, h = canvas.height;
    if (nextMode === 'rain' || nextMode === 'heavy-rain') {
      const n = nextMode === 'heavy-rain' ? 75 : 40;
      particles = Array.from({ length: n }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        len: 12 + Math.random() * 14,
        spd: (nextMode === 'heavy-rain' ? 11 : 7) + Math.random() * 4,
        alpha: 0.08 + Math.random() * 0.14
      }));
    } else if (nextMode === 'snow') {
      particles = Array.from({ length: 48 }, () => ({
        x: Math.random() * w,
        y: Math.random() * h,
        r: 1.2 + Math.random() * 2.4,
        spd: 0.6 + Math.random() * 1.1,
        drift: (Math.random() - 0.5) * 0.6,
        alpha: 0.25 + Math.random() * 0.35
      }));
    } else if (nextMode === 'stars') {
      particles = Array.from({ length: 55 }, () => ({
        x: Math.random() * w,
        y: Math.random() * (h * 0.65),
        r: 0.6 + Math.random() * 1.3,
        phase: Math.random() * Math.PI * 2,
        speed: 0.008 + Math.random() * 0.015
      }));
    } else {
      particles = [];
    }
  }

  function tick() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (mode === 'rain' || mode === 'heavy-rain') {
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.45)';
      ctx.lineWidth = 1;
      for (const p of particles) {
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - 2, p.y + p.len);
        ctx.stroke();
        p.y += p.spd;
        p.x -= 0.8;
        if (p.y > canvas.height) { p.y = -p.len; p.x = Math.random() * canvas.width; }
      }
      ctx.globalAlpha = 1;
    } else if (mode === 'snow') {
      ctx.fillStyle = '#e0f2fe';
      for (const p of particles) {
        ctx.globalAlpha = p.alpha;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        p.y += p.spd;
        p.x += p.drift;
        if (p.y > canvas.height) { p.y = -4; p.x = Math.random() * canvas.width; }
      }
      ctx.globalAlpha = 1;
    } else if (mode === 'stars') {
      ctx.fillStyle = '#e2e8f0';
      for (const p of particles) {
        p.phase += p.speed;
        ctx.globalAlpha = 0.2 + 0.45 * (0.5 + 0.5 * Math.sin(p.phase));
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    if (particles.length > 0) {
      rafId = requestAnimationFrame(tick);
    } else {
      rafId = null;
    }
  }

  return {
    setMode(nextMode) {
      if (nextMode === mode) return;
      mode = nextMode;
      if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
      buildParticles(mode);
      if (particles.length > 0) rafId = requestAnimationFrame(tick);
      else ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  };
}

/* ------------------------------------------------------------------------------
 * Event Listeners
 * ------------------------------------------------------------------------------ */
function bindEvents() {
  // Search submit
  DOM.searchForm.addEventListener('submit', (e) => {
    e.preventDefault();
    searchCityByName(DOM.cityInput.value);
  });

  // Debounced autocomplete
  DOM.cityInput.addEventListener('input', (e) => {
    const val = e.target.value;
    DOM.clearSearchBtn.hidden = val.length === 0;
    clearTimeout(AppState.debounceTimer);
    AppState.debounceTimer = setTimeout(() => fetchSuggestions(val), CONFIG.DEBOUNCE_MS);
  });

  DOM.clearSearchBtn.addEventListener('click', () => {
    DOM.cityInput.value = '';
    DOM.clearSearchBtn.hidden = true;
    DOM.searchSuggestions.hidden = true;
    DOM.cityInput.focus();
  });

  // Keyboard navigation in autocomplete
  DOM.cityInput.addEventListener('keydown', (e) => {
    const items = DOM.searchSuggestions.querySelectorAll('.suggestion-item');
    if (DOM.searchSuggestions.hidden || items.length === 0) return;

    if (e.key === 'ArrowDown') {
      e.preventDefault();
      AppState.selectedSuggestionIndex = (AppState.selectedSuggestionIndex + 1) % items.length;
      highlightSuggestion(items);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      AppState.selectedSuggestionIndex = (AppState.selectedSuggestionIndex - 1 + items.length) % items.length;
      highlightSuggestion(items);
    } else if (e.key === 'Enter' && AppState.selectedSuggestionIndex >= 0) {
      e.preventDefault();
      items[AppState.selectedSuggestionIndex].click();
    } else if (e.key === 'Escape') {
      DOM.searchSuggestions.hidden = true;
    }
  });

  // Global "/" or Ctrl/Cmd+K focuses search
  document.addEventListener('keydown', (e) => {
    const tag = document.activeElement?.tagName;
    if ((e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA') || ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k')) {
      e.preventDefault();
      DOM.cityInput.focus();
      DOM.cityInput.select();
    }
  });

  document.addEventListener('click', (e) => {
    if (!DOM.searchForm.contains(e.target)) {
      DOM.searchSuggestions.hidden = true;
    }
  });

  // Quick chips
  DOM.quickChips.forEach(chip => {
    chip.addEventListener('click', () => searchCityByName(chip.dataset.city));
  });

  // Favorites & Clear Recent
  DOM.favoriteBtn.addEventListener('click', toggleFavoriteCurrent);
  DOM.clearRecentBtn.addEventListener('click', () => {
    AppState.recentCities = [];
    writeStorage(CONFIG.STORAGE_KEYS.RECENT, []);
    renderLocationChips();
    showToast('Recent search history cleared', 'info', 2500);
  });

  // Header controls
  DOM.unitCBtn.addEventListener('click', () => setUnit('C'));
  DOM.unitFBtn.addEventListener('click', () => setUnit('F'));
  DOM.geoBtn.addEventListener('click', () => locateByGPSAndLoad({ silentFallback: false }));
  DOM.errorLocateBtn.addEventListener('click', () => locateByGPSAndLoad({ silentFallback: false }));
  DOM.refreshBtn.addEventListener('click', () => {
    if (AppState.currentLocation) {
      loadWeatherForLocation(AppState.currentLocation, { forceRefresh: true });
      showToast(`Syncing live telemetry for ${AppState.currentLocation.name}…`, 'info', 2000);
    } else {
      autoLocateOnStartup();
    }
  });

  // Hourly carousel arrows
  DOM.hourlyLeft.addEventListener('click', () => DOM.hourlyTrack.scrollBy({ left: -320, behavior: 'smooth' }));
  DOM.hourlyRight.addEventListener('click', () => DOM.hourlyTrack.scrollBy({ left: 320, behavior: 'smooth' }));

  // Re-render SVG hourly curve cleanly on viewport resize
  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      if (AppState.weatherData) {
        renderHourly(AppState.weatherData.hourly, getCurrentHourIndex(AppState.weatherData));
      }
    }, 180);
  }, { passive: true });

  // Tab visibility & network listeners for true real-time sync
  document.addEventListener('visibilitychange', () => {
    if (!document.hidden && AppState.currentLocation && Date.now() - AppState.lastUpdatedAt > CONFIG.STALE_ON_FOCUS_MS) {
      loadWeatherForLocation(AppState.currentLocation, { forceRefresh: true, silent: true });
    }
  });

  window.addEventListener('online', () => {
    setSyncStatus('live', 'Back Online · Syncing…');
    if (AppState.currentLocation) {
      loadWeatherForLocation(AppState.currentLocation, { forceRefresh: true, silent: true });
    }
  });

  window.addEventListener('offline', () => {
    setSyncStatus('offline', 'Offline Mode');
    showToast('Connection lost — showing latest cached telemetry.', 'warning', 4000);
  });
}

function highlightSuggestion(items) {
  items.forEach((el, i) => {
    const active = i === AppState.selectedSuggestionIndex;
    el.classList.toggle('highlighted', active);
    if (active) el.scrollIntoView({ block: 'nearest' });
  });
}

/* ------------------------------------------------------------------------------
 * Bootstrap
 * ------------------------------------------------------------------------------ */
function init() {
  if (DOM.footerYear) {
    DOM.footerYear.textContent = String(new Date().getFullYear());
  }

  AppState.fxController = initWeatherFX();
  loadPreferences();
  bindEvents();

  updateLiveClock();
  AppState.clockTimer = setInterval(updateLiveClock, 1000);

  if (!navigator.onLine) {
    setSyncStatus('offline', 'Offline Mode');
  }

  // Automatically detect user's real city & country on launch
  autoLocateOnStartup();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init);
} else {
  init();
}
