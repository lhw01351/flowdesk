package kr.flowdesk.web.content;

import java.io.IOException;
import java.time.LocalDate;
import java.time.YearMonth;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import javax.servlet.http.HttpSession;
import kr.flowdesk.domain.Schedule;
import kr.flowdesk.service.content.ScheduleService;
import kr.flowdesk.web.system.AuthController;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.multipart.MultipartFile;

/**
 * 개인 일정 API — 로그인 사용자 본인 일정만
 * GET    /api/schedules?year=&month=   월 목록 (또는 from=&to=)
 * POST   /api/schedules                직접 등록
 * PUT    /api/schedules/{id}           수정 (직접 등록한 일정만)
 * DELETE /api/schedules/{id}           삭제
 * POST   /api/schedules/import         네이버 캘린더 .ics 가져오기 (multipart file)
 * DELETE /api/schedules/imported       가져온 네이버 일정 전체 삭제
 */
@RestController
@RequestMapping("/api/schedules")
public class ScheduleController {

  private final ScheduleService scheduleService;

  public ScheduleController(ScheduleService scheduleService) {
    this.scheduleService = scheduleService;
  }

  @GetMapping
  public ResponseEntity<?> list(
      @RequestParam(value = "from", required = false) String from,
      @RequestParam(value = "to", required = false) String to,
      @RequestParam(value = "year", required = false) Integer year,
      @RequestParam(value = "month", required = false) Integer month,
      HttpSession session) {
    String user = currentUser(session);
    if (user == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("로그인이 필요합니다."));
    }
    String[] range = resolveRange(from, to, year, month);
    List<Schedule> list = scheduleService.findRange(user, range[0], range[1]);
    Map<String, Object> body = new HashMap<>();
    body.put("username", user);
    body.put("from", range[0]);
    body.put("to", range[1]);
    body.put("list", list);
    return ResponseEntity.ok(body);
  }

  @GetMapping("/{id}")
  public ResponseEntity<?> one(@PathVariable String id, HttpSession session) {
    String user = currentUser(session);
    if (user == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("로그인이 필요합니다."));
    }
    Schedule row = scheduleService.findById(id);
    if (row == null || !user.equals(row.getUsername())) {
      return ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("없습니다."));
    }
    return ResponseEntity.ok(row);
  }

  @PostMapping
  public ResponseEntity<?> create(@RequestBody Schedule body, HttpSession session) {
    String user = currentUser(session);
    if (user == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("로그인이 필요합니다."));
    }
    return ResponseEntity.ok(scheduleService.create(user, body));
  }

  @PutMapping("/{id}")
  public ResponseEntity<?> update(@PathVariable String id, @RequestBody Schedule body, HttpSession session) {
    String user = currentUser(session);
    if (user == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("로그인이 필요합니다."));
    }
    Schedule updated = scheduleService.update(user, id, body);
    if (updated == null) {
      return ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("없습니다."));
    }
    return ResponseEntity.ok(updated);
  }

  @DeleteMapping("/{id}")
  public ResponseEntity<?> delete(@PathVariable String id, HttpSession session) {
    String user = currentUser(session);
    if (user == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("로그인이 필요합니다."));
    }
    if (!scheduleService.delete(user, id)) {
      return ResponseEntity.status(HttpStatus.NOT_FOUND).body(error("없습니다."));
    }
    Map<String, Object> ok = new HashMap<>();
    ok.put("ok", true);
    return ResponseEntity.ok(ok);
  }

  @PostMapping("/import")
  public ResponseEntity<?> importIcs(@RequestParam("file") MultipartFile file, HttpSession session) {
    String user = currentUser(session);
    if (user == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("로그인이 필요합니다."));
    }
    try {
      return ResponseEntity.ok(scheduleService.importIcs(user, file));
    } catch (IOException e) {
      return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(error("파일을 읽지 못했습니다."));
    }
  }

  @DeleteMapping("/imported")
  public ResponseEntity<?> deleteImported(HttpSession session) {
    String user = currentUser(session);
    if (user == null) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(error("로그인이 필요합니다."));
    }
    Map<String, Object> ok = new HashMap<>();
    ok.put("ok", true);
    ok.put("deleted", scheduleService.deleteImported(user));
    return ResponseEntity.ok(ok);
  }

  @ExceptionHandler(IllegalArgumentException.class)
  public ResponseEntity<?> badRequest(IllegalArgumentException e) {
    return ResponseEntity.badRequest().body(error(e.getMessage()));
  }

  private String currentUser(HttpSession session) {
    Object u = session.getAttribute(AuthController.SESSION_USER);
    return u == null ? null : String.valueOf(u);
  }

  private String[] resolveRange(String from, String to, Integer year, Integer month) {
    if (StringUtils.hasText(from) && StringUtils.hasText(to)) {
      return new String[]{from.substring(0, Math.min(10, from.length())), to.substring(0, Math.min(10, to.length()))};
    }
    YearMonth ym;
    if (year != null && month != null && month >= 1 && month <= 12) {
      ym = YearMonth.of(year, month);
    } else {
      LocalDate now = LocalDate.now();
      ym = YearMonth.of(now.getYear(), now.getMonth());
    }
    return new String[]{ym.atDay(1).toString(), ym.atEndOfMonth().toString()};
  }

  private Map<String, Object> error(String message) {
    Map<String, Object> m = new HashMap<>();
    m.put("ok", false);
    m.put("message", message);
    return m;
  }
}
