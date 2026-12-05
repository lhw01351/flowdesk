import { useCallback, useEffect, useRef, useState } from 'react';
import { Client } from '@stomp/stompjs';
import { CONTEXT_PATH } from '@/config/env';

/**
 * 실시간 채팅 연결 (STOMP over WebSocket)
 * - 서버(WebSocketConfig)는 /ws-chat 를 SockJS 로 열어 두었는데, SockJS 서버는
 *   '/ws-chat/websocket' 주소로 일반 WebSocket 도 받아 준다. 그래서 SockJS 라이브러리 없이
 *   @stomp/stompjs 하나로 붙는다. (세션 쿠키는 같은 주소라 자동으로 같이 간다)
 * - 구독: /topic/chat  · 전송: /app/chat.send
 *
 * @param onMessage 서버가 보낸 메시지 (data) => void  — 렌더마다 바뀌어도 되게 ref 로 보관
 * @returns {{ status, statusText, connect(force), disconnect(), send(payload) => boolean }}
 */
function wsUrl() {
  const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
  return proto + '//' + window.location.host + CONTEXT_PATH + '/ws-chat/websocket';
}

export default function useChatSocket(onMessage) {
  const clientRef = useRef(null);
  const handlerRef = useRef(onMessage);
  handlerRef.current = onMessage;
  // status: '' 대기/연결 중 · 'on' 연결됨 · 'err' 오류
  const [state, setState] = useState({ status: '', text: '연결 대기' });

  const disconnect = useCallback(function () {
    const c = clientRef.current;
    clientRef.current = null;
    if (c) c.deactivate();
  }, []);

  const connect = useCallback(function (force) {
    if (!force && clientRef.current && clientRef.current.connected) return;
    disconnect();
    setState({ status: '', text: '연결 중…' });
    const client = new Client({
      brokerURL: wsUrl(),
      reconnectDelay: 0, // 자동 재연결 없음 (기존과 같이 '새로고침' 버튼으로 재연결)
      onConnect() {
        if (clientRef.current !== client) return;
        setState({ status: 'on', text: '실시간 연결됨' });
        client.subscribe('/topic/chat', function (frame) {
          try { handlerRef.current(JSON.parse(frame.body)); } catch (e) { /* 잘못된 메시지 무시 */ }
        });
      },
      onWebSocketClose() {
        if (clientRef.current !== client) return;
        setState({ status: 'err', text: '연결 끊김 · 새로고침으로 재연결' });
      },
      onStompError() {
        if (clientRef.current !== client) return;
        setState({ status: 'err', text: '연결 오류 · 새로고침으로 재연결' });
      }
    });
    clientRef.current = client;
    client.activate();
  }, [disconnect]);

  /** 연결돼 있으면 소켓으로 보내고 true, 아니면 false (호출한 쪽이 HTTP 로 보냄) */
  const send = useCallback(function (payload) {
    const c = clientRef.current;
    if (!c || !c.connected) return false;
    c.publish({ destination: '/app/chat.send', body: JSON.stringify(payload) });
    return true;
  }, []);

  // 화면을 떠나면 연결 정리
  useEffect(function () { return disconnect; }, [disconnect]);

  return { status: state.status, statusText: state.text, setStatusText: setState, connect, disconnect, send };
}
