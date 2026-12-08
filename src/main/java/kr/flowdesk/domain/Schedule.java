package kr.flowdesk.domain;

/** 사용자별 일정 1건 (직접 등록 LOCAL / 네이버 ICS 가져오기 NAVER) */
public class Schedule {

  private String id;
  private String username;
  private String source;
  private String extUid;
  private String title;
  private String location;
  private String content;
  private String allDayYn;
  private String startDt;
  private String endDt;
  private String recurRule;
  private String createDt;
  private String modifyDt;

  public String getId() { return id; }
  public void setId(String id) { this.id = id; }

  public String getUsername() { return username; }
  public void setUsername(String username) { this.username = username; }

  public String getSource() { return source; }
  public void setSource(String source) { this.source = source; }

  public String getExtUid() { return extUid; }
  public void setExtUid(String extUid) { this.extUid = extUid; }

  public String getTitle() { return title; }
  public void setTitle(String title) { this.title = title; }

  public String getLocation() { return location; }
  public void setLocation(String location) { this.location = location; }

  public String getContent() { return content; }
  public void setContent(String content) { this.content = content; }

  public String getAllDayYn() { return allDayYn; }
  public void setAllDayYn(String allDayYn) { this.allDayYn = allDayYn; }

  public String getStartDt() { return startDt; }
  public void setStartDt(String startDt) { this.startDt = startDt; }

  public String getEndDt() { return endDt; }
  public void setEndDt(String endDt) { this.endDt = endDt; }

  public String getRecurRule() { return recurRule; }
  public void setRecurRule(String recurRule) { this.recurRule = recurRule; }

  public String getCreateDt() { return createDt; }
  public void setCreateDt(String createDt) { this.createDt = createDt; }

  public String getModifyDt() { return modifyDt; }
  public void setModifyDt(String modifyDt) { this.modifyDt = modifyDt; }
}
