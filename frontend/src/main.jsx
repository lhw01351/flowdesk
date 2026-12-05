import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { APP_BASE } from '@/config/env';
import { AuthProvider } from '@/features/auth/AuthContext';
import { ToastProvider } from '@/components/Toast';
import { ConfirmProvider } from '@/components/ConfirmDialog';
import App from './App';
import './styles/index.css';

/**
 * React 진입점: index.html 의 <div id="root"> 에 앱을 붙인다
 * - BrowserRouter: 주소 이동을 새로고침 없이 처리 (basename = /flowdesk/app 또는 /app)
 * - AuthProvider : 로그인 사용자 정보를 모든 화면에 제공
 * - ToastProvider · ConfirmProvider : 알림 메시지 · 확인창을 어느 화면에서나 쓰도록 제공
 */
createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter basename={APP_BASE}>
      <AuthProvider>
        <ToastProvider>
          <ConfirmProvider>
            <App />
          </ConfirmProvider>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
