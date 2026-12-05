import { useEffect, useState } from 'react';
import { loadJson, saveJson } from '@/utils/storage';
import { WX_DEFAULT, fetchForecast, hitLabel, searchPlaces, wxIcon, wxLabel } from './weatherApi';

/**
 * 날씨 패널 내용: 지역 검색 · 새로고침 · 내 위치(GPS) · 현재/5일 예보
 * 마지막으로 본 위치는 localStorage(fd-home-weather-v2)에 기억 (기존 키 그대로)
 * @param onChanged 내용 높이가 바뀌었을 때 (리마인드 패널과 높이 맞추기)
 */
const WX_KEY = 'fd-home-weather-v2';

export default function WeatherPanel({ onChanged }) {
  const [query, setQuery] = useState(WX_DEFAULT.label);
  const [hits, setHits] = useState([]);
  const [status, setStatus] = useState('위치를 불러오는 중…');
  const [place, setPlace] = useState(null); // { lat, lon, label }
  const [wx, setWx] = useState(null);

  /** 날씨 조회 후 표시 · 위치 기억 */
  async function showWeather(lat, lon, label) {
    setStatus('날씨 불러오는 중…');
    setHits([]);
    const data = await fetchForecast(lat, lon);
    const p = { lat, lon, label: label || '' };
    setWx(data);
    setPlace(p);
    saveJson(WX_KEY, p);
    if (label) setQuery(label);
    setStatus('');
  }

  // 처음: 기억된 위치 → 없으면 가산동
  useEffect(function () {
    const saved = loadJson(WX_KEY, null);
    const p = saved && saved.lat != null && saved.lon != null ? saved : WX_DEFAULT;
    setQuery(p.label || WX_DEFAULT.label);
    showWeather(p.lat, p.lon, p.label || WX_DEFAULT.label)
      .catch(() => showWeather(WX_DEFAULT.lat, WX_DEFAULT.lon, WX_DEFAULT.label))
      .catch(() => setStatus('날씨를 불러오지 못했습니다'));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(function () { if (onChanged) onChanged(); }, [wx, hits, status, onChanged]);

  async function onSearch() {
    const q = query.trim();
    if (!q) { setStatus('지역명을 입력하세요'); setHits([]); return; }
    setStatus('지역 검색 중…');
    setHits([]);
    try {
      const found = await searchPlaces(q);
      if (!found.length) { setStatus('검색 결과가 없습니다. 예: 서울 금천구 가산동'); return; }
      if (found.length === 1) { await showWeather(found[0].latitude, found[0].longitude, hitLabel(found[0])); return; }
      setStatus('검색 결과 ' + found.length + '건 · 원하는 지역을 선택하세요');
      setHits(found);
    } catch (e) {
      setStatus('검색 실패');
    }
  }

  async function onRefresh() {
    const p = place || loadJson(WX_KEY, null) || WX_DEFAULT;
    try {
      await showWeather(p.lat, p.lon, p.label || WX_DEFAULT.label);
      setStatus('날씨를 갱신했습니다');
      setTimeout(() => setStatus(''), 1600);
    } catch (e) {
      setStatus('날씨 갱신 실패');
    }
  }

  function onGps() {
    setStatus('GPS 위치 확인 중…');
    function fallback() {
      setStatus('위치 확인 실패 · 기본 지역(가산동)으로 표시합니다.');
      showWeather(WX_DEFAULT.lat, WX_DEFAULT.lon, WX_DEFAULT.label).catch(() => setStatus('날씨 조회 실패'));
    }
    if (!navigator.geolocation) { fallback(); return; }
    navigator.geolocation.getCurrentPosition(
      (pos) => showWeather(pos.coords.latitude, pos.coords.longitude, '현재 위치').catch(() => setStatus('날씨 조회 실패')),
      fallback,
      { enableHighAccuracy: false, timeout: 8000, maximumAge: 300000 }
    );
  }

  return (
    <>
      <div className="wx-toolbar">
        <input
          type="search"
          placeholder="예: 서울 금천구 가산동"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); onSearch(); } }}
        />
        <button type="button" className="fd-btn fd-btn-ghost" onClick={onSearch}>검색</button>
        <button type="button" className="fd-btn fd-btn-ghost" title="현재 위치 날씨 새로고침" onClick={onRefresh}>새로고침</button>
        <button type="button" className="fd-btn fd-btn-primary" onClick={onGps}>내 위치</button>
      </div>
      <div className={'wx-hits' + (hits.length ? ' show' : '')} role="listbox" aria-label="검색 결과">
        {hits.map((h, i) => (
          <button
            key={i}
            type="button"
            className="wx-hit"
            role="option"
            onClick={() => showWeather(h.latitude, h.longitude, hitLabel(h)).catch(() => setStatus('날씨 조회 실패'))}
          >
            <div className="n">{hitLabel(h)}</div>
            {h.latitude != null && <div className="s">{Number(h.latitude).toFixed(3)}, {Number(h.longitude).toFixed(3)}</div>}
          </button>
        ))}
      </div>
      <div className="panel-note" style={{ margin: '0 0 8px' }}>{status}</div>
      {wx && (
        <div className="wx-main">
          <div className="wx-now">
            <div className="wx-icon" aria-hidden="true">{wxIcon(wx.code)}</div>
            <div className="wx-temp">{Math.round(wx.temp)}<span>°C</span></div>
          </div>
          <div className="wx-desc">{wxLabel(wx.code)}</div>
          <div className="wx-place">{place.label || place.lat.toFixed(2) + ', ' + place.lon.toFixed(2)}</div>
          <div className="wx-meta">
            <div>습도<strong>{wx.hum != null ? wx.hum + '%' : '-'}</strong></div>
            <div>풍속<strong>{wx.wind != null ? wx.wind + ' km/h' : '-'}</strong></div>
          </div>
          <div className="wx-daily">
            {wx.daily.map((d) => (
              <div key={d.date} className="wx-day">
                <div className="d">{d.date}</div>
                <div className="ico" title={wxLabel(d.code)}>{wxIcon(d.code)}</div>
                <div className="r">{Math.round(d.min)}° / {Math.round(d.max)}°</div>
              </div>
            ))}
          </div>
        </div>
      )}
      <p className="panel-note">Open-Meteo · 시/구/동 검색 또는 GPS</p>
    </>
  );
}
