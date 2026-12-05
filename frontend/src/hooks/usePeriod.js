import { useCallback, useState } from 'react';
import { lastNDays } from '@/utils/date';
import { loadJson, saveJson } from '@/utils/storage';

/**
 * 기간 선택 상태 (최근 15일 / 30일 / 전체 / 직접 입력) + localStorage 저장
 * 기존 화면의 loadSavedRange / saveRange 와 같은 키·형식이라 기존 화면과 선택이 공유된다.
 *
 * [React 개념] 커스텀 훅
 * - use 로 시작하는 함수 안에서 useState 등을 묶어 두면, 여러 화면이 같은 로직을 재사용할 수 있다.
 */
export default function usePeriod(storageKey) {
  const [period, setPeriod] = useState(function () { return readSaved(storageKey); });

  /** 모드 변경 (custom 은 날짜가 비어 있으면 최근 15일로 채움) */
  const changeMode = useCallback(function (mode) {
    let next;
    if (mode === '15') next = { mode, ...lastNDays(15) };
    else if (mode === '30') next = { mode, ...lastNDays(30) };
    else if (mode === 'all') next = { mode, from: '', to: '' };
    else {
      next = { mode: 'custom', from: period.from, to: period.to };
      if (!next.from || !next.to) next = { mode: 'custom', ...lastNDays(15) };
    }
    setPeriod(next);
    save(storageKey, next);
  }, [storageKey, period.from, period.to]);

  /** 직접 입력 기간 적용 */
  const applyCustom = useCallback(function (from, to) {
    if (!from || !to) return;
    const next = { mode: 'custom', from, to };
    setPeriod(next);
    save(storageKey, next);
  }, [storageKey]);

  return { ...period, changeMode, applyCustom };
}

/** 저장값 읽기 (없거나 이상하면 최근 15일) */
function readSaved(key) {
  const o = loadJson(key, null);
  if (o && o.mode === 'custom' && o.from && o.to) return { mode: 'custom', from: o.from, to: o.to };
  if (o && o.mode === '30') return { mode: '30', ...lastNDays(30) };
  if (o && o.mode === 'all') return { mode: 'all', from: '', to: '' };
  return { mode: '15', ...lastNDays(15) };
}

/** 같은 키에 다른 값(예: 접속 로그 필터)이 함께 저장돼 있을 수 있어 합쳐서 저장 */
function save(key, period) {
  saveJson(key, { ...loadJson(key, {}), mode: period.mode, from: period.from, to: period.to });
}
