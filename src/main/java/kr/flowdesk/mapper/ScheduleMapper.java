package kr.flowdesk.mapper;

import java.util.List;
import kr.flowdesk.domain.Schedule;
import org.apache.ibatis.annotations.Mapper;
import org.apache.ibatis.annotations.Param;

@Mapper
public interface ScheduleMapper {

  /** 기간(from ~ to)과 하루라도 겹치는 일정 */
  List<Schedule> selectByUserAndRange(
      @Param("username") String username,
      @Param("from") String from,
      @Param("to") String to);

  Schedule selectById(@Param("id") String id);

  /** ICS 다시 가져오기 시 중복 확인용 */
  Schedule selectByExtUid(
      @Param("username") String username,
      @Param("source") String source,
      @Param("extUid") String extUid);

  int insert(Schedule row);

  int update(Schedule row);

  int delete(@Param("id") String id, @Param("username") String username);

  /** 가져온 일정(source) 일괄 삭제 */
  int deleteBySource(@Param("username") String username, @Param("source") String source);
}
