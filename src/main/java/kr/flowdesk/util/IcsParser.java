package kr.flowdesk.util;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * ICS(iCalendar) 파일 → 일정 목록 변환
 * - 네이버 캘린더 "가져오기/내보내기(백업)"로 받은 .ics 파일을 읽는 용도
 * - 외부 라이브러리 없이 일정 표시에 필요한 항목만 읽는다
 *   (UID, SUMMARY, LOCATION, DESCRIPTION, DTSTART, DTEND, RRULE, RECURRENCE-ID, STATUS)
 * - 반복 일정(RRULE)은 펼치지 않고 첫 회차만 돌려준다. 규칙 원문은 rrule 에 담아 둔다.
 *
 * ICS 파일 모양 (줄 단위 "이름;파라미터:값")
 *   BEGIN:VEVENT
 *   UID:abc@naver.com
 *   DTSTART;TZID=Asia/Seoul:20261208T090000
 *   DTEND;TZID=Asia/Seoul:20261208T100000
 *   SUMMARY:회의
 *   END:VEVENT
 */
public final class IcsParser {

  /** 저장·표시 기준 시간대 (UTC 'Z' 나 다른 TZID 로 온 시각은 한국 시각으로 바꾼다) */
  public static final ZoneId ZONE = ZoneId.of("Asia/Seoul");

  private static final DateTimeFormatter D8 = DateTimeFormatter.ofPattern("yyyyMMdd");
  private static final DateTimeFormatter DT15 = DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss");

  private IcsParser() {}

  /** 파싱 결과 일정 1건 */
  public static class Event {
    public String uid;
    public String title;
    public String location;
    public String description;
    public String rrule;
    public boolean allDay;
    /** 시작 (하루 종일이면 그날 00:00) */
    public LocalDateTime start;
    /** 종료 (하루 종일이면 마지막 날 00:00 — 끝나는 날 '포함') */
    public LocalDateTime end;
  }

  /**
   * ICS 본문 전체 → 일정 목록
   * 취소된 일정(STATUS:CANCELLED)과 시작일이 없는 일정은 건너뛴다.
   */
  public static List<Event> parse(String text) {
    List<Event> result = new ArrayList<>();
    if (text == null) return result;

    Map<String, Prop> props = null; // VEVENT 안에 있을 때만 not null
    int nested = 0;                  // VEVENT 안의 VALARM(알림) 같은 하위 블록 깊이

    for (String line : unfold(text)) {
      Prop p = Prop.of(line);
      if (p == null) continue;

      if ("BEGIN".equals(p.name)) {
        if ("VEVENT".equalsIgnoreCase(p.value)) {
          props = new HashMap<>();
          nested = 0;
        } else if (props != null) {
          nested++;
        }
        continue;
      }
      if ("END".equals(p.name)) {
        if ("VEVENT".equalsIgnoreCase(p.value) && props != null) {
          Event e = toEvent(props);
          if (e != null) result.add(e);
          props = null;
        } else if (props != null && nested > 0) {
          nested--;
        }
        continue;
      }
      // VEVENT 바로 아래 항목만 사용 (VALARM 의 DESCRIPTION 등은 무시)
      if (props != null && nested == 0 && !props.containsKey(p.name)) {
        props.put(p.name, p);
      }
    }
    return result;
  }

  /** VEVENT 항목 묶음 → Event. 쓸 수 없는 일정이면 null */
  private static Event toEvent(Map<String, Prop> props) {
    Prop status = props.get("STATUS");
    if (status != null && "CANCELLED".equalsIgnoreCase(status.value)) return null;

    Prop dtStart = props.get("DTSTART");
    if (dtStart == null) return null;

    Event e = new Event();
    e.allDay = dtStart.isDateOnly();
    e.start = dtStart.toDateTime();
    if (e.start == null) return null;

    Prop dtEnd = props.get("DTEND");
    LocalDateTime end = dtEnd == null ? null : dtEnd.toDateTime();
    if (e.allDay) {
      // ICS 의 하루 종일 종료일은 '다음 날'(포함 안 함)로 적혀 있어 하루를 뺀다
      end = end == null ? e.start : end.minusDays(1);
    } else if (end == null) {
      end = e.start;
    }
    e.end = end.isBefore(e.start) ? e.start : end;

    e.title = textOf(props, "SUMMARY");
    if (e.title == null || e.title.trim().isEmpty()) e.title = "(제목 없음)";
    e.location = textOf(props, "LOCATION");
    e.description = textOf(props, "DESCRIPTION");
    e.rrule = props.containsKey("RRULE") ? props.get("RRULE").value : null;

    // 중복 판단 키: UID (반복 일정 중 한 회차만 바꾼 건 RECURRENCE-ID 로 구분)
    String uid = textOf(props, "UID");
    if (uid == null || uid.trim().isEmpty()) {
      // UID 가 없는 파일 대비: 시작 시각 + 제목으로 키를 만든다
      uid = "nouid-" + e.start + "-" + Integer.toHexString(e.title.hashCode());
    }
    Prop recurId = props.get("RECURRENCE-ID");
    e.uid = recurId == null ? uid.trim() : uid.trim() + "#" + recurId.value;
    return e;
  }

  private static String textOf(Map<String, Prop> props, String name) {
    Prop p = props.get(name);
    return p == null ? null : unescape(p.value);
  }

  /**
   * 접힌 줄 펼치기: ICS 는 긴 줄을 "줄바꿈 + 공백(또는 탭)"으로 나눠 쓴다.
   * 공백으로 시작하는 줄은 앞 줄에 이어 붙인다.
   */
  static List<String> unfold(String text) {
    String s = text.startsWith("﻿") ? text.substring(1) : text; // BOM 제거
    String[] raw = s.split("\r\n|\n|\r");
    List<String> lines = new ArrayList<>();
    StringBuilder cur = null;
    for (String r : raw) {
      if (cur != null && !r.isEmpty() && (r.charAt(0) == ' ' || r.charAt(0) == '\t')) {
        cur.append(r.substring(1));
        continue;
      }
      if (cur != null) lines.add(cur.toString());
      cur = new StringBuilder(r);
    }
    if (cur != null) lines.add(cur.toString());
    return lines;
  }

  /** 글자 이스케이프 풀기: \n → 줄바꿈, \, → , \; → ; \\ → \ */
  static String unescape(String v) {
    if (v == null) return null;
    StringBuilder sb = new StringBuilder(v.length());
    for (int i = 0; i < v.length(); i++) {
      char c = v.charAt(i);
      if (c == '\\' && i + 1 < v.length()) {
        char n = v.charAt(++i);
        if (n == 'n' || n == 'N') sb.append('\n');
        else sb.append(n);
      } else {
        sb.append(c);
      }
    }
    return sb.toString();
  }

  /** 한 줄 "NAME;PARAM=..;PARAM=..:VALUE" 를 나눈 결과 */
  static class Prop {
    String name;
    String value;
    Map<String, String> params = new HashMap<>();

    static Prop of(String line) {
      if (line == null || line.isEmpty()) return null;
      // 값 시작 ':' 찾기 — 파라미터 값의 따옴표("...") 안 ':' 는 건너뛴다
      int colon = -1;
      boolean quoted = false;
      for (int i = 0; i < line.length(); i++) {
        char c = line.charAt(i);
        if (c == '"') quoted = !quoted;
        else if (c == ':' && !quoted) { colon = i; break; }
      }
      if (colon < 0) return null;

      Prop p = new Prop();
      p.value = line.substring(colon + 1);
      String[] head = line.substring(0, colon).split(";");
      p.name = head[0].trim().toUpperCase();
      for (int i = 1; i < head.length; i++) {
        int eq = head[i].indexOf('=');
        if (eq > 0) {
          String v = head[i].substring(eq + 1).replace("\"", "");
          p.params.put(head[i].substring(0, eq).trim().toUpperCase(), v);
        }
      }
      return p;
    }

    /** 날짜만 있는 값인지 (VALUE=DATE 또는 8자리) */
    boolean isDateOnly() {
      return "DATE".equalsIgnoreCase(params.get("VALUE")) || value.trim().length() == 8;
    }

    /**
     * 날짜/일시 값 → 한국 시각 LocalDateTime. 읽을 수 없으면 null
     *  20261208            : 날짜만 (00:00)
     *  20261208T090000Z    : UTC → 한국 시각
     *  20261208T090000 + TZID : 그 시간대 → 한국 시각
     *  20261208T090000     : 시간대 없음 → 그대로 한국 시각으로 본다
     */
    LocalDateTime toDateTime() {
      String v = value.trim();
      try {
        if (isDateOnly()) {
          return LocalDate.parse(v.substring(0, 8), D8).atStartOfDay();
        }
        boolean utc = v.endsWith("Z") || v.endsWith("z");
        String body = utc ? v.substring(0, v.length() - 1) : v;
        if (body.length() > 15) body = body.substring(0, 15);
        LocalDateTime t = LocalDateTime.parse(body, DT15);
        if (utc) {
          return t.atOffset(ZoneOffset.UTC).atZoneSameInstant(ZONE).toLocalDateTime();
        }
        String tzid = params.get("TZID");
        if (tzid != null) {
          return t.atZone(zoneOf(tzid)).withZoneSameInstant(ZONE).toLocalDateTime();
        }
        return t;
      } catch (RuntimeException e) {
        return null;
      }
    }

    /** TZID → ZoneId. 모르는 이름(윈도우식 등)이면 한국 시간대로 본다 */
    private static ZoneId zoneOf(String tzid) {
      try {
        return ZoneId.of(tzid.trim());
      } catch (RuntimeException e) {
        return ZONE;
      }
    }
  }
}
