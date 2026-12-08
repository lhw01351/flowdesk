package kr.flowdesk.service.content;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.UUID;
import kr.flowdesk.domain.Schedule;
import kr.flowdesk.mapper.ScheduleMapper;
import kr.flowdesk.util.IcsParser;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.util.StringUtils;
import org.springframework.web.multipart.MultipartFile;

/**
 * 개인 일정
 * - LOCAL : FlowDesk 화면에서 직접 등록·수정
 * - NAVER : 네이버 캘린더에서 내보낸 .ics 파일을 올려서 가져옴 (수정은 네이버에서 → 다시 가져오기)
 */
@Service
public class ScheduleService {

  public static final String SOURCE_LOCAL = "LOCAL";
  public static final String SOURCE_NAVER = "NAVER";

  /** ICS 파일 최대 크기 (multipart 설정 5MB 안쪽) */
  private static final long MAX_ICS_BYTES = 5L * 1024 * 1024;

  private static final DateTimeFormatter DT = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
  /** 일정 시작·종료 저장 형식 */
  private static final DateTimeFormatter YMDHM = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm");

  private final ScheduleMapper scheduleMapper;

  public ScheduleService(ScheduleMapper scheduleMapper) {
    this.scheduleMapper = scheduleMapper;
  }

  public List<Schedule> findRange(String username, String from, String to) {
    return scheduleMapper.selectByUserAndRange(username, from, to);
  }

  public Schedule findById(String id) {
    return scheduleMapper.selectById(id);
  }

  public Schedule create(String username, Schedule body) {
    Schedule row = new Schedule();
    row.setId(newId());
    row.setUsername(username);
    row.setSource(SOURCE_LOCAL);
    applyBody(row, body);
    String now = LocalDateTime.now().format(DT);
    row.setCreateDt(now);
    row.setModifyDt(now);
    scheduleMapper.insert(row);
    return row;
  }

  public Schedule update(String username, String id, Schedule body) {
    Schedule existing = scheduleMapper.selectById(id);
    if (existing == null || !username.equals(existing.getUsername())) {
      return null;
    }
    if (SOURCE_NAVER.equals(existing.getSource())) {
      throw new IllegalArgumentException("네이버에서 가져온 일정은 네이버 캘린더에서 수정한 뒤 다시 가져오세요.");
    }
    applyBody(existing, body);
    existing.setModifyDt(LocalDateTime.now().format(DT));
    scheduleMapper.update(existing);
    return existing;
  }

  public boolean delete(String username, String id) {
    return scheduleMapper.delete(id, username) > 0;
  }

  /** 가져온 네이버 일정 전체 삭제 (네이버에서 지운 일정까지 맞추고 싶을 때: 전체 삭제 → 다시 가져오기) */
  public int deleteImported(String username) {
    return scheduleMapper.deleteBySource(username, SOURCE_NAVER);
  }

  /**
   * 네이버 캘린더 .ics 파일 가져오기
   * - UID 가 같은 일정이 이미 있으면: 내용이 바뀐 경우만 수정, 같으면 건너뜀(중복 방지)
   * - 없으면 새로 저장
   * @return { total, inserted, updated, skipped }
   */
  @Transactional
  public Map<String, Object> importIcs(String username, MultipartFile file) throws IOException {
    if (file == null || file.isEmpty()) {
      throw new IllegalArgumentException("파일을 선택하세요.");
    }
    String name = file.getOriginalFilename() == null ? "" : file.getOriginalFilename().toLowerCase();
    if (!name.endsWith(".ics")) {
      throw new IllegalArgumentException(".ics 파일만 올릴 수 있습니다.");
    }
    if (file.getSize() > MAX_ICS_BYTES) {
      throw new IllegalArgumentException("파일이 너무 큽니다. (최대 5MB)");
    }

    String text = new String(file.getBytes(), StandardCharsets.UTF_8);
    if (!text.contains("BEGIN:VCALENDAR")) {
      throw new IllegalArgumentException("ICS(캘린더) 형식의 파일이 아닙니다.");
    }
    List<IcsParser.Event> events = IcsParser.parse(text);

    int inserted = 0;
    int updated = 0;
    int skipped = 0;
    String now = LocalDateTime.now().format(DT);
    for (IcsParser.Event e : events) {
      Schedule incoming = fromEvent(e);
      Schedule existing = scheduleMapper.selectByExtUid(username, SOURCE_NAVER, incoming.getExtUid());
      if (existing == null) {
        incoming.setId(newId());
        incoming.setUsername(username);
        incoming.setCreateDt(now);
        incoming.setModifyDt(now);
        scheduleMapper.insert(incoming);
        inserted++;
      } else if (sameContent(existing, incoming)) {
        skipped++;
      } else {
        existing.setTitle(incoming.getTitle());
        existing.setLocation(incoming.getLocation());
        existing.setContent(incoming.getContent());
        existing.setAllDayYn(incoming.getAllDayYn());
        existing.setStartDt(incoming.getStartDt());
        existing.setEndDt(incoming.getEndDt());
        existing.setRecurRule(incoming.getRecurRule());
        existing.setModifyDt(now);
        scheduleMapper.update(existing);
        updated++;
      }
    }

    Map<String, Object> result = new HashMap<>();
    result.put("total", events.size());
    result.put("inserted", inserted);
    result.put("updated", updated);
    result.put("skipped", skipped);
    return result;
  }

  /** ICS 일정 1건 → 저장용 Schedule (id·사용자·일시 기록은 호출하는 쪽에서) */
  private Schedule fromEvent(IcsParser.Event e) {
    Schedule s = new Schedule();
    s.setSource(SOURCE_NAVER);
    s.setExtUid(cut(e.uid, 500));
    s.setTitle(cut(e.title.trim(), 200));
    s.setLocation(cut(emptyToNull(e.location), 300));
    s.setContent(cut(emptyToNull(e.description), 2000));
    s.setAllDayYn(e.allDay ? "Y" : "N");
    s.setStartDt(e.start.format(YMDHM));
    // 하루 종일 일정은 마지막 날 23:59 까지로 저장 → 기간 조회가 단순해진다
    s.setEndDt(e.allDay ? e.end.toLocalDate() + " 23:59" : e.end.format(YMDHM));
    s.setRecurRule(cut(e.rrule, 500));
    return s;
  }

  private boolean sameContent(Schedule a, Schedule b) {
    return Objects.equals(a.getTitle(), b.getTitle())
        && Objects.equals(a.getLocation(), b.getLocation())
        && Objects.equals(a.getContent(), b.getContent())
        && Objects.equals(a.getAllDayYn(), b.getAllDayYn())
        && Objects.equals(a.getStartDt(), b.getStartDt())
        && Objects.equals(a.getEndDt(), b.getEndDt())
        && Objects.equals(a.getRecurRule(), b.getRecurRule());
  }

  /** 화면 입력값 검증 후 row 에 반영 (직접 등록·수정 공용) */
  private void applyBody(Schedule row, Schedule body) {
    row.setTitle(requireTitle(body.getTitle()));
    row.setLocation(cut(emptyToNull(body.getLocation()), 300));
    row.setContent(cut(emptyToNull(body.getContent()), 2000));
    boolean allDay = "Y".equalsIgnoreCase(body.getAllDayYn());
    row.setAllDayYn(allDay ? "Y" : "N");

    String start = normalizeDt(body.getStartDt(), "00:00");
    if (start == null) {
      throw new IllegalArgumentException("시작 일시를 입력하세요.");
    }
    String end = normalizeDt(body.getEndDt(), allDay ? "23:59" : null);
    if (allDay) {
      start = start.substring(0, 10) + " 00:00";
      end = (end == null ? start.substring(0, 10) : end.substring(0, 10)) + " 23:59";
    } else if (end == null) {
      end = start;
    }
    if (end.compareTo(start) < 0) {
      throw new IllegalArgumentException("종료 일시가 시작 일시보다 빠릅니다.");
    }
    row.setStartDt(start);
    row.setEndDt(end);
  }

  /**
   * 입력 일시 → 'yyyy-MM-dd HH:mm'
   * 'yyyy-MM-ddTHH:mm'(브라우저 datetime-local) 도 받고, 날짜만 오면 defaultTime 을 붙인다.
   */
  private String normalizeDt(String v, String defaultTime) {
    if (!StringUtils.hasText(v)) return null;
    String s = v.trim().replace('T', ' ');
    if (s.length() >= 16) s = s.substring(0, 16);
    else if (s.length() == 10 && defaultTime != null) s = s + " " + defaultTime;
    if (!s.matches("\\d{4}-\\d{2}-\\d{2} \\d{2}:\\d{2}")) {
      throw new IllegalArgumentException("일시 형식이 올바르지 않습니다.");
    }
    return s;
  }

  private String requireTitle(String title) {
    if (!StringUtils.hasText(title)) {
      throw new IllegalArgumentException("제목을 입력하세요.");
    }
    return cut(title.trim(), 200);
  }

  private static String emptyToNull(String v) {
    return StringUtils.hasText(v) ? v.trim() : null;
  }

  private static String cut(String v, int max) {
    return v != null && v.length() > max ? v.substring(0, max) : v;
  }

  private static String newId() {
    return UUID.randomUUID().toString().replace("-", "");
  }
}
