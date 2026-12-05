import { useCallback, useEffect, useRef, useState } from 'react';
import { useToast } from '@/components/Toast';
import '@legacy/css/profile-crop.css';

/**
 * 프로필 사진 원형 크롭 팝업 (기존 js/profile-crop.js 를 React 로 옮김)
 * - 열리면 바로 파일 선택 → 드래그·휠·슬라이더로 위치/크기 조정 → 확인 시 400px JPEG Blob
 *
 * [React 개념] state 와 ref 구분
 * - 드래그 중 위치·배율처럼 매 프레임 바뀌지만 React 가 다시 그릴 필요 없는 값은 ref(drag)에 두고
 *   캔버스에 직접 그린다(paint). 화면 문구(힌트, 슬라이더)만 state 로 둔다.
 * @param open      열림 여부
 * @param onConfirm (blob) => void
 * @param onClose   () => void
 */
const OUT_SIZE = 400;
const VIEW_W = 640;
const VIEW_H = 420;
const CIRCLE_R = 130;

export default function ProfileCropDialog({ open, onConfirm, onClose }) {
  const toast = useToast();
  const canvasRef = useRef(null);
  const fileRef = useRef(null);
  // 이미지 · 배율 · 위치 · 드래그 상태 (그리기 전용)
  const drag = useRef({ img: null, url: null, scale: 1, minScale: 1, ox: 0, oy: 0, dragging: false, lastX: 0, lastY: 0 });
  const [hasImage, setHasImage] = useState(false);
  const [zoom, setZoom] = useState(100);
  // onClose 가 렌더마다 새 함수여도 effect 가 다시 돌지 않도록 ref 에 최신값 보관
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  /** 캔버스 다시 그리기: 배경 → 이미지 → 원 밖 딤 → 원 테두리 */
  const paint = useCallback(function () {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const s = drag.current;
    ctx.clearRect(0, 0, VIEW_W, VIEW_H);
    ctx.fillStyle = '#1a1c28';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    if (!s.img) return;
    ctx.drawImage(s.img, s.ox, s.oy, s.img.naturalWidth * s.scale, s.img.naturalHeight * s.scale);
    ctx.save();
    ctx.fillStyle = 'rgba(10,12,20,0.58)';
    ctx.beginPath();
    ctx.rect(0, 0, VIEW_W, VIEW_H);
    ctx.arc(VIEW_W / 2, VIEW_H / 2, CIRCLE_R, 0, Math.PI * 2, true);
    ctx.fill('evenodd');
    ctx.restore();
    ctx.beginPath();
    ctx.arc(VIEW_W / 2, VIEW_H / 2, CIRCLE_R, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.92)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }, []);

  /** 원이 이미지 밖으로 나가지 않도록 위치 제한 */
  function clampOffset() {
    const s = drag.current;
    if (!s.img) return;
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    const w = s.img.naturalWidth * s.scale;
    const h = s.img.naturalHeight * s.scale;
    s.ox = Math.min(cx - CIRCLE_R, Math.max(cx + CIRCLE_R - w, s.ox));
    s.oy = Math.min(cy - CIRCLE_R, Math.max(cy + CIRCLE_R - h, s.oy));
  }

  /** 가운데를 기준으로 배율 변경 (최소 ~ 최소×3) */
  function setScale(next) {
    const s = drag.current;
    const cx = VIEW_W / 2;
    const cy = VIEW_H / 2;
    const imgCx = (cx - s.ox) / s.scale;
    const imgCy = (cy - s.oy) / s.scale;
    s.scale = Math.max(s.minScale, Math.min(s.minScale * 3, next));
    s.ox = cx - imgCx * s.scale;
    s.oy = cy - imgCy * s.scale;
    clampOffset();
  }

  /** 화면 크기와 캔버스 픽셀 비율 (작은 화면에서 드래그 거리 보정) */
  function canvasScale() {
    const rect = canvasRef.current.getBoundingClientRect();
    return rect.width > 0 ? VIEW_W / rect.width : 1;
  }

  /** 상태 초기화 (닫을 때) */
  const resetState = useCallback(function () {
    const s = drag.current;
    if (s.url) { try { URL.revokeObjectURL(s.url); } catch (e) {} }
    drag.current = { img: null, url: null, scale: 1, minScale: 1, ox: 0, oy: 0, dragging: false, lastX: 0, lastY: 0 };
    setHasImage(false);
    setZoom(100);
  }, []);

  // 열릴 때: 빈 캔버스 그리고 바로 파일 선택창 (기존 UX). 닫힐 때: 정리
  useEffect(function () {
    if (!open) return undefined;
    paint();
    const t = setTimeout(function () {
      if (fileRef.current) { fileRef.current.value = ''; fileRef.current.click(); }
    }, 40);
    function onKey(e) { if (e.key === 'Escape') closeRef.current(); }
    document.addEventListener('keydown', onKey);
    return function () {
      clearTimeout(t);
      document.removeEventListener('keydown', onKey);
      resetState();
    };
  }, [open, paint, resetState]);

  // 드래그는 캔버스 밖으로 나가도 이어지도록 window 에 등록 · 휠/터치는 passive:false 필요
  useEffect(function () {
    if (!open) return undefined;
    const canvas = canvasRef.current;
    function move(x, y) {
      const s = drag.current;
      if (!s.dragging || !s.img) return;
      const k = canvasScale();
      s.ox += (x - s.lastX) * k;
      s.oy += (y - s.lastY) * k;
      s.lastX = x;
      s.lastY = y;
      clampOffset();
      paint();
    }
    function onMouseMove(e) { move(e.clientX, e.clientY); }
    function onUp() { drag.current.dragging = false; }
    function onTouchStart(e) {
      if (!drag.current.img || !e.touches.length) return;
      e.preventDefault();
      Object.assign(drag.current, { dragging: true, lastX: e.touches[0].clientX, lastY: e.touches[0].clientY });
    }
    function onTouchMove(e) {
      if (!e.touches.length) return;
      e.preventDefault();
      move(e.touches[0].clientX, e.touches[0].clientY);
    }
    function onWheel(e) {
      const s = drag.current;
      if (!s.img) return;
      e.preventDefault();
      setScale(s.scale * (e.deltaY < 0 ? 1.06 : 0.94));
      setZoom(Math.round((s.scale / s.minScale) * 100));
      paint();
    }
    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mouseup', onUp);
    canvas.addEventListener('touchstart', onTouchStart, { passive: false });
    canvas.addEventListener('touchmove', onTouchMove, { passive: false });
    canvas.addEventListener('touchend', onUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    return function () {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mouseup', onUp);
      canvas.removeEventListener('touchstart', onTouchStart);
      canvas.removeEventListener('touchmove', onTouchMove);
      canvas.removeEventListener('touchend', onUp);
      canvas.removeEventListener('wheel', onWheel);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, paint]);

  function onMouseDown(e) {
    if (!drag.current.img) return;
    Object.assign(drag.current, { dragging: true, lastX: e.clientX, lastY: e.clientY });
  }

  /** 파일 선택 → 이미지 로드 → 원을 가득 채우는 최소 배율로 가운데 배치 */
  function loadFile(file) {
    if (!file || !file.type || file.type.indexOf('image/') !== 0) {
      toast('이미지 파일만 선택할 수 있습니다.');
      return;
    }
    const s = drag.current;
    if (s.url) { try { URL.revokeObjectURL(s.url); } catch (e) {} }
    s.url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = function () {
      const diameter = CIRCLE_R * 2;
      s.img = img;
      s.minScale = Math.max(diameter / img.naturalWidth, diameter / img.naturalHeight);
      s.scale = s.minScale;
      s.ox = (VIEW_W - img.naturalWidth * s.scale) / 2;
      s.oy = (VIEW_H - img.naturalHeight * s.scale) / 2;
      clampOffset();
      setHasImage(true);
      setZoom(100);
      paint();
    };
    img.onerror = function () { toast('이미지를 불러오지 못했습니다.'); };
    img.src = s.url;
  }

  function onZoom(value) {
    const s = drag.current;
    setZoom(value);
    if (!s.img) return;
    setScale((value / 100) * s.minScale);
    paint();
  }

  /** 원 영역만 잘라 400x400 JPEG 로 */
  function confirmCrop() {
    const s = drag.current;
    if (!s.img) { toast('사진을 먼저 선택해주세요.'); return; }
    const sx = (VIEW_W / 2 - CIRCLE_R - s.ox) / s.scale;
    const sy = (VIEW_H / 2 - CIRCLE_R - s.oy) / s.scale;
    const sw = (CIRCLE_R * 2) / s.scale;
    const out = document.createElement('canvas');
    out.width = OUT_SIZE;
    out.height = OUT_SIZE;
    const ctx = out.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(s.img, sx, sy, sw, sw, 0, 0, OUT_SIZE, OUT_SIZE);
    out.toBlob(function (blob) {
      if (!blob) { toast('크롭 결과 생성에 실패했습니다.'); return; }
      onConfirm(blob);
    }, 'image/jpeg', 0.92);
  }

  return (
    <div className={'fd-crop-backdrop' + (open ? ' show' : '')} onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="fd-crop-dialog" role="dialog" aria-modal="true" aria-labelledby="fdCropTitle">
        <div className="fd-crop-head">
          <div className="fd-crop-title" id="fdCropTitle">프로필 사진 변경</div>
          <button type="button" className="fd-crop-x" aria-label="닫기" onClick={onClose}>×</button>
        </div>
        <div className="fd-crop-body">
          <div className="fd-crop-stage">
            <canvas ref={canvasRef} width={VIEW_W} height={VIEW_H} onMouseDown={onMouseDown}></canvas>
            {!hasImage && <div className="fd-crop-hint">사진을 선택해주세요</div>}
          </div>
          <div className="fd-crop-zoom-row">
            <span>축소</span>
            <input type="range" min={100} max={300} value={zoom} disabled={!hasImage} onChange={(e) => onZoom(Number(e.target.value))} />
            <span>확대</span>
          </div>
          <div className="fd-crop-guide">원 안에 얼굴이 오도록 드래그·확대해 주세요.</div>
        </div>
        <div className="fd-crop-actions">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/gif,image/webp"
            hidden
            onChange={(e) => { if (e.target.files && e.target.files[0]) loadFile(e.target.files[0]); }}
          />
          <button type="button" className="fd-btn fd-btn-primary" onClick={() => { fileRef.current.value = ''; fileRef.current.click(); }}>사진변경</button>
          <button type="button" className="fd-btn fd-btn-primary" onClick={confirmCrop}>확인</button>
          <button type="button" className="fd-btn" onClick={onClose}>닫기</button>
        </div>
      </div>
    </div>
  );
}
