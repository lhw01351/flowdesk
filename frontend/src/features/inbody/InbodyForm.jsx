/**
 * 인바디 측정 입력 폼 (기존 health.html 의 #inbodyForm)
 * - 숫자 칸이 많아서 FIELDS 표로 정의하고 map 으로 그린다. 칸 추가는 표에 한 줄만 넣으면 된다.
 * @param form     입력값 객체 (숫자도 화면에서는 문자열로 들고 있다)
 * @param onChange (name, value) => void
 */
export const NUMBER_FIELDS = [
  ['heightCm', '키 (cm)', '0.1'],
  ['age', '나이', '1'],
  null, // 성별(select) 자리
  ['weightKg', '체중 kg', '0.1', true],
  ['skeletalMuscleKg', '골격근량 kg', '0.1'],
  ['bodyFatMassKg', '체지방량 kg', '0.1'],
  ['fatFreeMassKg', '제지방량 kg', '0.1'],
  ['totalBodyWaterKg', '체수분 kg', '0.1'],
  ['proteinKg', '단백질 kg', '0.1'],
  ['mineralKg', '무기질 kg', '0.01'],
  ['bmi', 'BMI', '0.1'],
  ['percentBodyFat', '체지방률 %', '0.1'],
  ['waistHipRatio', '복부지방률', '0.01'],
  ['bmrKcal', '기초대사량 kcal', '1'],
  ['visceralFatLevel', '내장지방 Lv', '1'],
  ['fitnessScore', '신체발달점수', '1'],
  ['muscleControlKg', '근육조절 kg', '0.1'],
  ['fatControlKg', '지방조절 kg', '0.1']
];

export default function InbodyForm({ form, editing, onChange, onSubmit, onReset }) {
  return (
    <div className="fd-card">
      <div className="fd-card-title">{editing ? '인바디 측정 수정' : '인바디 측정 등록'}</div>
      <div className="fd-card-desc">InBody 결과지 기준으로 입력하세요. 측정일·체중은 필수입니다.</div>
      <form onSubmit={onSubmit}>
        <div className="form-grid">
          <div className="fd-field">
            <label htmlFor="measuredAt">측정일 <span className="req">*</span></label>
            <input type="date" id="measuredAt" required value={form.measuredAt} onChange={(e) => onChange('measuredAt', e.target.value)} />
          </div>
          {NUMBER_FIELDS.map((f) => {
            if (!f) {
              return (
                <div key="gender" className="fd-field">
                  <label htmlFor="gender">성별</label>
                  <select id="gender" value={form.gender} onChange={(e) => onChange('gender', e.target.value)}>
                    <option value="남">남</option>
                    <option value="여">여</option>
                  </select>
                </div>
              );
            }
            const [name, label, step, required] = f;
            return (
              <div key={name} className="fd-field">
                <label htmlFor={name}>{label} {required && <span className="req">*</span>}</label>
                <input
                  type="number"
                  id={name}
                  step={step}
                  required={!!required}
                  value={form[name]}
                  onChange={(e) => onChange(name, e.target.value)}
                />
              </div>
            );
          })}
          <div className="fd-field span-4">
            <label htmlFor="note">메모</label>
            <textarea id="note" rows={2} placeholder="예: S Fitness 측정" value={form.note} onChange={(e) => onChange('note', e.target.value)} />
          </div>
        </div>
        <div className="form-actions">
          <button type="submit" className="fd-btn fd-btn-primary">{editing ? '수정 저장' : '저장'}</button>
          <button type="button" className="fd-btn fd-btn-ghost" onClick={onReset}>초기화</button>
        </div>
      </form>
    </div>
  );
}
