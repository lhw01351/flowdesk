package kr.flowdesk.config;

import org.springframework.boot.web.servlet.ServletContextInitializer;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.servlet.config.annotation.CorsRegistry;
import org.springframework.web.servlet.config.annotation.ViewControllerRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * 앱 컨텍스트 루트(/flowdesk/) → React 화면(/app/) (미로그인은 React 가 /app/login 으로)
 * 기존 정적 HTML 주소(북마크·메뉴 DB의 page 값)는 같은 기능의 React 경로로 리다이렉트
 * API CORS · 세션 타임아웃
 */
@Configuration
public class WebConfig implements WebMvcConfigurer {

  /** Servlet 4: 분 단위. YAML 2h / web.xml 120 과 동일하게 맞춤 */
  private static final int SESSION_TIMEOUT_MINUTES = 120;

  /** 기존 HTML → React 경로 (React 쪽 routes/menuRoutes.js 와 같은 짝) */
  private static final String[][] LEGACY_PAGES = {
    {"/login.html", "/app/login"},
    {"/home.html", "/app/"},
    {"/index.html", "/app/inquiries"},
    {"/health.html", "/app/inbody"},
    {"/remind.html", "/app/remind"},
    {"/access.html", "/app/access"},
    {"/users.html", "/app/users"},
    {"/menus.html", "/app/menus"},
    {"/chat-files.html", "/app/chat-files"}
  };

  @Override
  public void addViewControllers(ViewControllerRegistry registry) {
    registry.addRedirectViewController("/", "/app/");
    for (String[] p : LEGACY_PAGES) {
      registry.addRedirectViewController(p[0], p[1]);
    }
  }

  @Override
  public void addCorsMappings(CorsRegistry registry) {
    registry.addMapping("/api/**").allowedOriginPatterns("*").allowedMethods("*");
  }

  @Bean
  public ServletContextInitializer sessionTimeoutInitializer() {
    return servletContext -> servletContext.setSessionTimeout(SESSION_TIMEOUT_MINUTES);
  }
}
