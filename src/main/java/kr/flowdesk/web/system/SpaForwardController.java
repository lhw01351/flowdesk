package kr.flowdesk.web.system;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * React 화면(/app/**) 새로고침 지원
 * - React 는 index.html 하나에서 주소만 바꿔 화면을 그린다(SPA).
 * - /app/remind 같은 주소로 새로고침하면 그런 파일이 없어 404 가 나므로 index.html 로 넘겨준다.
 * - 점(.)이 들어간 경로(assets/index-xxx.js 등 실제 파일)는 대상이 아니다 → 정적 리소스로 처리
 */
@Controller
public class SpaForwardController {

  @GetMapping({"/app", "/app/", "/app/{p1:[^\\.]*}", "/app/{p1:[^\\.]*}/{p2:[^\\.]*}"})
  public String forwardToIndex() {
    return "forward:/app/index.html";
  }
}
