package kr.flowdesk.util;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.time.LocalDateTime;
import java.util.List;
import org.junit.jupiter.api.Test;

/** IcsParser 단위 테스트 — 네이버 캘린더 내보내기 파일과 같은 모양의 샘플로 확인 */
class IcsParserTest {

  private static final String SAMPLE = String.join("\r\n",
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//NHN Corp//Naver Calendar 1.0//KO",
      "BEGIN:VEVENT",
      "UID:event-1@naver.com",
      "DTSTART;TZID=Asia/Seoul:20261208T090000",
      "DTEND;TZID=Asia/Seoul:20261208T103000",
      "SUMMARY:주간 회의\\, 정리",
      "LOCATION:회의실 A",
      "DESCRIPTION:첫 줄\\n둘째 줄이 아주 길어서 ",
      " 접혀 있음",
      "BEGIN:VALARM",
      "DESCRIPTION:알림 설명은 무시",
      "END:VALARM",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:event-2@naver.com",
      "DTSTART;VALUE=DATE:20261224",
      "DTEND;VALUE=DATE:20261226",
      "SUMMARY:연차",
      "RRULE:FREQ=YEARLY",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:event-3@naver.com",
      "DTSTART:20261210T000000Z",
      "SUMMARY:UTC 일정",
      "END:VEVENT",
      "BEGIN:VEVENT",
      "UID:event-4@naver.com",
      "STATUS:CANCELLED",
      "DTSTART:20261211T000000",
      "SUMMARY:취소됨",
      "END:VEVENT",
      "END:VCALENDAR");

  @Test
  void parsesTimedAllDayAndUtcEvents() {
    List<IcsParser.Event> list = IcsParser.parse("﻿" + SAMPLE);
    assertEquals(3, list.size(), "취소된 일정은 빠져야 한다");

    IcsParser.Event timed = list.get(0);
    assertEquals("event-1@naver.com", timed.uid);
    assertEquals("주간 회의, 정리", timed.title);
    assertEquals("회의실 A", timed.location);
    assertEquals("첫 줄\n둘째 줄이 아주 길어서 접혀 있음", timed.description);
    assertFalse(timed.allDay);
    assertEquals(LocalDateTime.of(2026, 12, 8, 9, 0), timed.start);
    assertEquals(LocalDateTime.of(2026, 12, 8, 10, 30), timed.end);

    IcsParser.Event allDay = list.get(1);
    assertTrue(allDay.allDay);
    assertEquals(LocalDateTime.of(2026, 12, 24, 0, 0), allDay.start);
    assertEquals(LocalDateTime.of(2026, 12, 25, 0, 0), allDay.end, "종료일(26일)은 포함 안 함 → 25일까지");
    assertEquals("FREQ=YEARLY", allDay.rrule);

    IcsParser.Event utc = list.get(2);
    assertEquals(LocalDateTime.of(2026, 12, 10, 9, 0), utc.start, "UTC 0시 = 한국 9시");
    assertEquals(utc.start, utc.end, "DTEND 없으면 시작과 같게");
  }
}
