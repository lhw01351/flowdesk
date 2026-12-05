/**
 * 날씨 조회 (외부 무료 API — 서버를 거치지 않고 브라우저에서 바로 호출)
 * - Open-Meteo: 지역 검색(geocoding) + 예보(forecast)
 * - Nominatim(OpenStreetMap): 구/동 단위 검색 보강
 * 기존 home.html 의 검색어 변환 · 결과 병합 규칙을 그대로 옮겼다.
 */

export const WX_DEFAULT = { lat: 37.477, lon: 126.883, label: '서울특별시 금천구 가산동' };

const WX_CODE = {
  0: '맑음', 1: '대체로 맑음', 2: '구름 조금', 3: '흐림',
  45: '안개', 48: '착빙 안개',
  51: '이슬비', 53: '이슬비', 55: '강한 이슬비',
  61: '비', 63: '비', 65: '강한 비',
  71: '눈', 73: '눈', 75: '강한 눈',
  80: '소나기', 81: '소나기', 82: '강한 소나기',
  95: '뇌우', 96: '뇌우·우박', 99: '뇌우·우박'
};
const WX_ICON = {
  0: '☀️', 1: '🌤', 2: '⛅', 3: '☁️',
  45: '🌫', 48: '🌫',
  51: '🌦', 53: '🌦', 55: '🌧',
  61: '🌧', 63: '🌧', 65: '⛈',
  71: '🌨', 73: '❄️', 75: '❄️',
  80: '🌦', 81: '🌧', 82: '⛈',
  95: '⛈', 96: '⛈', 99: '⛈'
};
export function wxIcon(code) { return WX_ICON[code] || '🌡'; }
export function wxLabel(code) { return WX_CODE[code] || ('코드 ' + code); }

/** 검색 결과 표시 이름 */
export function hitLabel(hit) {
  if (hit.label) return hit.label;
  return [hit.name, hit.admin2, hit.admin1, hit.country].filter(Boolean).filter((v, i, a) => a.indexOf(v) === i).join(' ');
}

/** 한국어 주소 → 검색어 후보 (예: '서울특별시 금천구 가산동' → '서울 금천구 가산동', '금천구 가산동', '가산동') */
function buildQueryVariants(raw) {
  const q = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!q) return [];
  const variants = [];
  function add(v) {
    const s = String(v || '').trim().replace(/\s+/g, ' ');
    if (s && variants.indexOf(s) < 0) variants.push(s);
  }
  add(q);
  const norm = q.replace(/특별자치시|광역시|특별시|자치시/g, '시').replace(/특별자치도|자치도/g, '도');
  add(norm);
  add(norm.replace(/([가-힣]+)시\b/g, '$1'));
  const parts = norm.replace(/([가-힣]+)시\b/g, '$1').split(/\s+/).filter(Boolean);
  if (parts.length >= 2) add(parts.slice(-2).join(' '));
  if (parts.length >= 1) add(parts[parts.length - 1]);
  // '서울시금천구가산동' 처럼 붙여 쓴 경우
  const m = q.replace(/\s+/g, '').match(/^(.+?(?:시|도))?(.+?구)?(.+?(?:동|읍|면|리))?$/);
  if (m) {
    const city = (m[1] || '').replace(/(특별자치시|광역시|특별시|시)$/, '');
    const gu = m[2] || '';
    const dong = m[3] || '';
    if (city && gu && dong) add(city + ' ' + gu + ' ' + dong);
    if (gu && dong) add(gu + ' ' + dong);
    if (dong) add(dong);
  }
  return variants.slice(0, 6);
}

async function geocodeOpenMeteo(name) {
  const url = 'https://geocoding-api.open-meteo.com/v1/search?name=' + encodeURIComponent(name) + '&count=8&language=ko&format=json&countryCode=kr';
  const res = await fetch(url);
  if (!res.ok) return [];
  const data = await res.json();
  return (data.results || []).map((r) => ({
    name: r.name, admin1: r.admin1, admin2: r.admin2, country: r.country,
    country_code: r.country_code, latitude: r.latitude, longitude: r.longitude
  }));
}

async function geocodeNominatim(name) {
  try {
    const url = 'https://nominatim.openstreetmap.org/search?q=' + encodeURIComponent(name) + '&format=json&addressdetails=1&limit=6&countrycodes=kr&accept-language=ko';
    const res = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!res.ok) return [];
    const data = await res.json();
    return (data || []).map((r) => {
      const a = r.address || {};
      const dong = a.suburb || a.neighbourhood || a.quarter || a.village || a.town || '';
      const gu = a.borough || a.city_district || a.county || a.municipality || '';
      const city = a.city || a.state || a.province || '';
      const label = [city, gu, dong || r.name].filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(' ');
      return {
        name: dong || r.name, admin1: city, admin2: gu, country: a.country || '대한민국', country_code: 'kr',
        latitude: Number(r.lat), longitude: Number(r.lon), label: label || r.display_name
      };
    });
  } catch (e) {
    return [];
  }
}

/** 지역 검색 → 최대 8건 (좌표 중복 제거, 한국 우선) */
export async function searchPlaces(q) {
  const variants = buildQueryVariants(q);
  const merged = [];
  const seen = {};
  function pushAll(list) {
    (list || []).forEach((h) => {
      if (h.latitude == null || h.longitude == null) return;
      const k = Number(h.latitude).toFixed(3) + ',' + Number(h.longitude).toFixed(3);
      if (seen[k]) return;
      seen[k] = true;
      merged.push(h);
    });
  }
  (await Promise.all(variants.map((v) => geocodeOpenMeteo(v).catch(() => [])))).forEach(pushAll);
  // 결과가 없거나 구/동 입력이면 Nominatim 으로 보강
  if (!merged.length || /[구동읍면리]/.test(q) || variants.length > 1) {
    (await Promise.all(variants.slice(0, 3).map((v) => geocodeNominatim(v)))).forEach(pushAll);
  }
  merged.sort((a, b) => ((a.country_code || '').toLowerCase() === 'kr' ? 0 : 1) - ((b.country_code || '').toLowerCase() === 'kr' ? 0 : 1));
  return merged.slice(0, 8);
}

/** 현재 날씨 + 5일 예보 → { code, temp, hum, wind, daily:[{ date, code, min, max }] } */
export async function fetchForecast(lat, lon) {
  const url = 'https://api.open-meteo.com/v1/forecast?latitude=' + lat + '&longitude=' + lon +
    '&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m' +
    '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=5';
  const res = await fetch(url);
  if (!res.ok) throw new Error('weather api');
  const data = await res.json();
  const cur = data.current || {};
  const daily = data.daily || {};
  return {
    code: cur.weather_code,
    temp: cur.temperature_2m,
    hum: cur.relative_humidity_2m,
    wind: cur.wind_speed_10m,
    daily: (daily.time || []).map((t, i) => ({
      date: String(t).substring(5),
      code: (daily.weather_code || [])[i],
      min: (daily.temperature_2m_min || [])[i],
      max: (daily.temperature_2m_max || [])[i]
    }))
  };
}
