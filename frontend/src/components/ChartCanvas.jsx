import { useEffect, useRef } from 'react';
import Chart from 'chart.js/auto';

/**
 * Chart.js 차트 하나 (기존 화면은 CDN 의 new Chart(...) 를 직접 호출)
 * - config(type, data, options)가 바뀌면 차트를 다시 만든다.
 *
 * [React 개념] 외부 라이브러리 연결
 * - React 가 그리지 않는 것(캔버스 위의 차트)은 useRef 로 DOM 을 잡아서 라이브러리에 넘기고,
 *   useEffect 의 cleanup 에서 destroy() 로 정리한다. 안 하면 차트가 겹치거나 메모리가 샌다.
 */
export default function ChartCanvas({ config }) {
  const canvasRef = useRef(null);

  useEffect(function () {
    if (!canvasRef.current || !config) return undefined;
    const chart = new Chart(canvasRef.current.getContext('2d'), config);
    return function () { chart.destroy(); };
  }, [config]);

  return <canvas ref={canvasRef}></canvas>;
}
