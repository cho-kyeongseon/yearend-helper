/* 내 공제 찾기: 네 단계 질문에 답하면 받을 수 있는 공제·챙길 서류·전달 메모를 정리한다.
 * 기준: 2026년 귀속(2027년 초 연말정산). 근거는 refs 에 단다 — G·H: 국세청 2025년 귀속 책자, L: 2026년 개정세법 요약.
 * 새 연도로 바꿀 때: 아래 Y 의 날짜와 RULES 의 금액·요건을 고친다.
 * app.js 의 $, esc, C, DOC_TITLES, pageText, locText, showTab, pickItem 을 쓴다.
 */
"use strict";

const Y = {
  year: 2026, next: 2027,
  kid20: "2006.1.1. 이후 출생", age60: "1966.12.31. 이전 출생", age70: "1956.12.31. 이전 출생",
  kidTax: "2016.12.31. 이전 출생", minor: "2008.1.1. 이후 출생",
};
const INCOME = "연간 소득금액 100만원 이하(근로소득만 있으면 총급여 500만원 이하)";

/* ============================================================ 질문
 * type: one(하나 선택) | many(여러 개 선택). when 이 거짓이면 묻지 않는다. */
const F_STEPS = [
  { key: "me", title: "나", note: `${Y.year}년 12월 31일 상황을 기준으로 골라 주세요.`, qs: [
    { id: "salary", q: `${Y.year}년 총급여는 얼마쯤인가요?`, hint: "세전 연봉에서 식대 같은 비과세 수당을 뺀 금액입니다. 이직했다면 두 회사를 합칩니다.",
      opts: [["1", "4,147만원 이하"], ["2", "4,147만 초과 5,500만원 이하"], ["3", "5,500만 초과 7,000만원 이하"], ["4", "7,000만 초과 8,000만원 이하"], ["5", "8,000만원 초과"]] },
    { id: "work", q: "올해 근무 기간은 어떤가요?", opts: [["full", "1월부터 12월까지 계속"], ["mid", "중간에 입사"], ["moved", "중간에 이직"]] },
    { id: "sex", q: "성별은 무엇인가요?", hint: "부녀자공제를 판단할 때만 씁니다.", opts: [["f", "여성"], ["m", "남성"]] },
    { id: "married", q: "12월 31일 현재 혼인신고한 배우자가 있나요?", hint: "올해 이혼했으면 없음, 올해 사별했으면 있음으로 고릅니다.", opts: [["y", "있음"], ["n", "없음"]] },
    { id: "wed", q: `${Y.year}년에 혼인신고를 했나요?`, when: (a) => a.married === "y",
      opts: [["first", "네, 혼인세액공제는 처음"], ["again", "네, 전에 혼인세액공제를 받음"], ["n", "아니오"]] },
    { id: "head", q: "주민등록상 세대주인가요?", hint: "혼자 사는 1인 세대도 세대주입니다.", opts: [["y", "세대주"], ["n", "세대원"]] },
    { id: "homes", q: "나와 세대원이 가진 집은 모두 몇 채인가요?", hint: "따로 사는 배우자가 가진 집도 셉니다. 전세·월세로 사는 집은 세지 않습니다.", opts: [["0", "없음"], ["1", "1채"], ["2", "2채 이상"]] },
    { id: "sme", q: "중소기업에 다니고, 입사할 때 아래에 해당했나요?", hint: "15~34세 청년(군 복무 기간은 최대 6년까지 빼고 계산), 60세 이상, 장애인, 경력단절 근로자",
      opts: [["y", "해당함"], ["n", "해당 없음"], ["u", "잘 모름"]] },
  ] },
  { key: "family", title: "가족", note: `부양가족은 ${INCOME}여야 기본공제를 받습니다.`, qs: [
    { id: "spouseInc", q: "배우자의 소득이 기준 이하인가요?", when: (a) => a.married === "y", opts: [["y", "기준 이하 또는 소득 없음"], ["n", "기준 초과(맞벌이 등)"], ["u", "잘 모름"]] },
    { id: "kids", q: "내가 공제받을 20세 이하 자녀·손자녀는 몇 명인가요?", hint: `${Y.kid20}, 소득 기준 이하. 배우자가 공제받을 자녀는 빼고 셉니다.`, opts: [["0", "없음"], ["1", "1명"], ["2", "2명"], ["3", "3명"], ["4", "4명 이상"]] },
    { id: "kids9", q: `그중 ${Y.kidTax} 자녀는 몇 명인가요?`, when: (a) => +a.kids > 0, hint: "2026년 귀속 자녀세액공제는 9세 이상부터이고, 2017년생은 대상이 아닙니다.",
      opts: (a) => [["0", "없음"], ["1", "1명"], ["2", "2명"], ["3", "3명"], ["4", "4명 이상"]].slice(0, +a.kids + 1) },
    { id: "born", q: `${Y.year}년에 출생하거나 입양한 자녀가 있나요?`, type: "many", when: (a) => +a.kids > 0 && +(a.kids9 || 0) < +a.kids, hint: "여러 명이면 모두 고릅니다. 없으면 그대로 넘어가세요.",
      opts: [["1", "첫째"], ["2", "둘째"], ["3", "셋째 이상"]] },
    { id: "parents", q: "부양하는 부모님·조부모님이 있나요?", hint: `배우자의 부모님도 해당합니다. 따로 살아도 실제로 부양하면 됩니다. 60세 이상은 ${Y.age60}입니다.`, opts: [["y", "60세 이상"], ["u60", "60세 미만만 있음"], ["n", "없음"]] },
    { id: "parentsInc", q: "그 부모님의 소득이 기준 이하인가요?", when: (a) => a.parents === "y", opts: [["y", "기준 이하"], ["n", "기준 초과"], ["u", "잘 모름"]] },
    { id: "parents70", q: "그중 70세 이상인 분이 있나요?", when: (a) => a.parents === "y" && a.parentsInc !== "n", hint: Y.age70, opts: [["y", "있음"], ["n", "없음"]] },
    { id: "sib", q: "주민등록상 함께 사는 형제자매가 있나요?", hint: "학업·요양·근무로 잠시 따로 사는 경우도 포함합니다.", opts: [["y", "20세 이하 또는 60세 이상, 소득 기준 이하"], ["no", "있지만 나이나 소득이 안 맞음"], ["n", "없음"]] },
    { id: "dis", q: "장애인(항시 치료가 필요한 중증환자 포함)이 있나요?", type: "many", hint: "장애인은 나이 요건을 따지지 않습니다. 없으면 그대로 넘어가세요.",
      opts: [["me", "본인"], ["ok", "소득 기준 이하인 가족"], ["over", "소득 기준을 넘는 가족"]] },
  ] },
  { key: "home", title: "집", note: "12월 31일 현재 사는 집을 기준으로 골라 주세요.", qs: [
    { id: "live", q: "어떤 집에 살고 있나요?", opts: [["rent", "월세"], ["loan", "전세, 전세대출 있음"], ["jeonse", "전세, 대출 없음"], ["mort", "내 집, 주택담보대출 있음"], ["own", "내 집, 대출 없음"], ["etc", "부모님 집 등 기타"]] },
    { id: "apart", q: "배우자와 서로 다른 시·군·구에 살고 있나요?", when: (a) => a.married === "y" && a.live === "rent", hint: "주말부부처럼 주민등록 주소지가 다른 경우입니다.", opts: [["y", "네"], ["n", "아니오"]] },
    { id: "subs", q: "주택청약종합저축에 올해 납입했나요?", opts: [["y", "네"], ["n", "아니오"]] },
  ] },
  { key: "spend", title: "지출", note: `${Y.year}년에 해당하는 것을 모두 고르세요. 없으면 그대로 결과를 보면 됩니다.`, qs: [
    { id: "spend", q: "올해 이런 지출이 있었나요?", type: "many", opts: [
      ["card", "신용카드·체크카드·현금영수증"], ["med", "병원비·약값·안경·산후조리원"], ["eduMe", "본인 교육비·학자금대출 상환"], ["eduKid", "자녀 교육비"],
      ["eduFam", "배우자·형제자매 교육비"], ["ins", "보장성보험료(실손·자동차 등)"], ["pen", "연금저축·IRP"], ["home", "고향사랑기부금"], ["don", "종교단체·공익단체 기부금"], ["pol", "정치자금 기부금"]] },
  ] },
];

/* ============================================================ 판단 */
const sal = (a) => +a.salary;
const kidsN = (a) => +a.kids || 0;
const kids9N = (a) => (kidsN(a) ? Math.min(+a.kids9 || 0, kidsN(a)) : 0);
const has = (a, k) => (a.spend || []).includes(k);
const dis = (a, k) => (a.dis || []).includes(k);
const ownsHome = (a) => a.homes !== "0" || a.live === "mort" || a.live === "own";
const parentOk = (a) => a.parents === "y" && a.parentsInc === "y";
const man = (n) => n.toLocaleString("ko-KR") + "만원";
const plus = (a) => (kidsN(a) === 4 ? " 이상" : "");
const childTax = (n) => (n === 0 ? 0 : n === 1 ? 25 : 55 + 40 * (n - 2));
const bornSum = (a) => (a.born || []).reduce((s, k) => s + { 1: 30, 2: 50, 3: 70 }[k], 0);
const cardLimit = (a) => (sal(a) <= 3 ? [300, 350, 400] : [250, 275, 300])[Math.min(kidsN(a), 2)];

/* judge: yes(받을 수 있음) | check(조건 확인) | no(받기 어려움) | auto(회사가 자동 반영) | null(해당 없음, 숨김)
 * check: '확인할 것' 목록, item: 체크리스트 항목 키 */
const F_RULES = [
  { id: "self", name: "본인 기본공제", kind: "소득공제", judge: () => "auto", amount: () => "150만원", why: () => "근로자 본인은 요건 없이 받습니다.", refs: [["G", 4]] },
  { id: "npsins", name: "국민연금·건강보험·고용보험료", kind: "소득공제", judge: () => "auto", amount: () => "본인 부담분 전액", why: () => "월급에서 뗀 금액을 회사가 반영합니다.", refs: [["G", 5]] },
  { id: "spouse", name: "배우자 기본공제", kind: "소득공제", item: "spouse",
    judge: (a) => (a.married !== "y" ? null : { y: "yes", n: "no", u: "check" }[a.spouseInc]), amount: () => "150만원",
    why: (a) => (a.spouseInc === "n" ? "배우자 소득이 기준을 넘습니다. 내가 낸 배우자 의료비는 소득과 관계없이 공제됩니다." : "배우자는 나이와 동거 여부를 따지지 않습니다."),
    check: () => [`배우자의 ${INCOME} 여부`], refs: [["G", 4], ["G", 8]] },
  { id: "kids", name: "자녀 기본공제", kind: "소득공제", item: "child", judge: (a) => (kidsN(a) ? "yes" : null), amount: (a) => man(150 * kidsN(a)) + plus(a),
    why: () => "1명당 150만원입니다. 함께 살지 않아도 되고, 부부 중 한 명만 받습니다.", refs: [["G", 4], ["G", 8]] },
  { id: "parents", name: "부모님 기본공제", kind: "소득공제", item: "parent",
    judge: (a) => (a.parents === "y" ? { y: "yes", n: "no", u: "check" }[a.parentsInc] : a.parents === "u60" ? (dis(a, "ok") ? "check" : "no") : null), amount: () => "1명당 150만원",
    why: (a) => (a.parents === "u60" ? `60세 이상(${Y.age60})이어야 합니다. 장애인이면 나이를 따지지 않습니다. 내가 낸 부모님 의료비는 나이와 관계없이 공제됩니다.`
      : a.parentsInc === "n" ? "부모님 소득이 기준을 넘습니다. 내가 낸 부모님 의료비는 소득과 관계없이 공제됩니다." : "따로 살아도 실제로 부양하면 됩니다. 형제자매 중 한 명만 받습니다."),
    check: (a) => (a.parents === "u60" ? ["소득 기준 이하인 장애인 가족이 부모님인지"] : [`부모님의 ${INCOME} 여부`]), refs: [["G", 4], ["G", 8]] },
  { id: "sib", name: "형제자매 기본공제", kind: "소득공제", item: "sibling", judge: (a) => ({ y: "yes", no: dis(a, "ok") ? "check" : "no" }[a.sib] || null), amount: () => "1명당 150만원",
    why: (a) => (a.sib === "y" ? "형제자매가 쓴 카드 금액은 공제되지 않습니다." : "20세 이하 또는 60세 이상이고 소득이 기준 이하여야 합니다. 장애인은 나이를 따지지 않습니다."),
    check: () => ["소득 기준 이하인 장애인 가족이 형제자매인지"], refs: [["G", 4], ["G", 8]] },
  { id: "old", name: "경로우대 추가공제", kind: "소득공제", judge: (a) => (a.parents === "y" && a.parents70 === "y" ? { y: "yes", u: "check" }[a.parentsInc] || null : null), amount: () => "1명당 100만원",
    why: () => `기본공제를 받는 70세 이상(${Y.age70}) 가족에게 더해집니다.`, check: () => ["부모님이 소득 기준을 충족해 기본공제를 받는지"], refs: [["G", 4], ["G", 8]] },
  { id: "dis", name: "장애인 추가공제", kind: "소득공제", item: "disabled", judge: (a) => (dis(a, "me") || dis(a, "ok") ? "yes" : dis(a, "over") ? "no" : null), amount: () => "1명당 200만원",
    why: (a) => (dis(a, "me") || dis(a, "ok") ? "기본공제와 별도로 더해집니다." + (dis(a, "over") ? " 소득 기준을 넘는 가족은 제외됩니다." : "") : "소득 기준을 넘는 가족은 장애인공제도 받을 수 없습니다."), refs: [["G", 4], ["G", 117]] },
  { id: "single", name: "한부모 추가공제", kind: "소득공제", item: "single_parent", judge: (a) => (a.married === "n" && kidsN(a) ? "yes" : null), amount: () => "100만원",
    why: () => "배우자 없이 기본공제대상 자녀가 있으면 받습니다. 부녀자공제와 겹치면 한부모공제만 적용합니다.", refs: [["G", 4], ["G", 117]] },
  { id: "woman", name: "부녀자 추가공제", kind: "소득공제", item: "woman",
    judge: (a) => {
      if (a.sex !== "f" || (a.married === "n" && kidsN(a))) return null;
      if (sal(a) > 1) return "no";
      if (a.married === "y") return "yes";
      if (a.head !== "y") return "no";
      if (parentOk(a) || a.sib === "y" || dis(a, "ok")) return "yes";
      return a.parents === "y" && a.parentsInc === "u" ? "check" : "no";
    }, amount: () => "50만원",
    why: (a) => (sal(a) > 1 ? "종합소득금액 3천만원(근로소득만 있으면 총급여 약 4,147만원) 이하여야 합니다." : a.married === "y" ? "배우자가 있는 여성은 세대주가 아니어도 받습니다." : "배우자가 없으면 기본공제대상 부양가족이 있는 세대주여야 합니다."),
    check: () => ["부모님이 소득 기준을 충족하는지"], refs: [["G", 8], ["G", 117]] },

  { id: "subs", name: "주택청약종합저축", kind: "소득공제", item: "subscription",
    judge: (a) => (a.subs !== "y" ? null : sal(a) > 3 || ownsHome(a) ? "no" : a.head === "y" || a.married === "y" ? "check" : "no"), amount: () => "납입액의 40%, 최대 120만원",
    why: (a) => (sal(a) > 3 ? "총급여 7천만원 이하만 받습니다." : ownsHome(a) ? "세대 전원이 무주택이어야 합니다." : a.head !== "y" && a.married !== "y" ? "세대주나 세대주의 배우자만 받습니다." : "연 납입액 300만원까지 인정합니다."),
    check: (a) => ["올해 내내 세대 전원이 집을 가진 적이 없는지", `은행에 무주택확인서를 냈는지(${Y.next}년 2월 말까지)`].concat(a.head === "y" ? [] : ["세대주가 내 배우자인지"]), refs: [["G", 140], ["L", "부분 7"]] },
  { id: "loan", name: "전세대출 원리금 상환액", kind: "소득공제", item: "rent_loan", judge: (a) => (a.live !== "loan" ? null : ownsHome(a) ? "no" : "check"), amount: () => "상환액의 40%, 청약과 합쳐 최대 400만원",
    why: (a) => (ownsHome(a) ? "12월 31일 현재 무주택 세대여야 합니다." : "국민주택규모 주택을 얻으려고 빌린 돈이어야 합니다."),
    check: (a) => ["전용 85㎡ 이하인지(수도권 밖 읍·면은 100㎡)", "입주·전입일 전후 3개월 안에 빌려 집주인 계좌로 들어갔는지"].concat(a.head === "y" ? [] : ["세대주가 주택자금 공제를 받지 않는지"]), refs: [["H", 9], ["H", 10], ["H", 11]] },
  { id: "mort", name: "주택담보대출 이자", kind: "소득공제", item: "mortgage", judge: (a) => (a.live !== "mort" ? null : a.homes === "2" ? "no" : "check"), amount: () => "이자상환액, 연 600만~2,000만원 한도",
    why: (a) => (a.homes === "2" ? "12월 31일 현재 세대가 가진 집이 2채 이상이면 받을 수 없습니다." : "상환 기간과 금리 방식에 따라 한도가 다릅니다."),
    check: (a) => ["취득 당시 기준시가가 기준 이하인지(2024년 이후 취득은 6억원)", "등기일부터 3개월 안에 본인 명의로 빌렸는지", "상환 기간이 10년 이상인지"].concat(a.head === "y" ? [] : ["세대주가 주택자금 공제를 받지 않고, 본인 명의 집에 실제로 사는지"]), refs: [["G", 5], ["H", 15], ["H", 16], ["H", 17]] },
  { id: "card", name: "신용카드 등 사용금액", kind: "소득공제", item: "card", changed: true, judge: (a) => (has(a, "card") ? "check" : null), amount: (a) => `기본 한도 ${man(cardLimit(a))}`,
    why: () => "총급여의 25%를 넘게 쓴 금액의 15~40%입니다. 전통시장·대중교통 등은 한도를 넘어도 추가로 공제됩니다. 2026년부터 자녀 수에 따라 기본 한도가 늘었습니다.",
    check: () => ["올해 쓴 금액이 총급여의 25%를 넘는지", "형제자매나 소득 기준을 넘는 가족의 카드를 뺐는지"], refs: [["L", "부분 6"], ["G", 5]] },

  { id: "sme", name: "중소기업 취업자 소득세 감면", kind: "세액감면", judge: (a) => ({ y: "check", u: "check" }[a.sme] || null), amount: () => "소득세의 70%(청년 90%), 연 200만원 한도",
    why: () => "취업일부터 3년(청년 5년) 동안 받습니다. 이직해도 처음 감면받은 취업일부터 기간을 셉니다.",
    check: () => ["회사에 감면신청서를 냈는지(기한이 지나도 낼 수 있음)", "회사 업종이 대상인지(전문서비스·보건·금융보험·교육서비스업 등은 제외)", "취업일부터 감면 기간이 남아 있는지"], refs: [["G", 168], ["G", 171], ["G", 10]] },

  { id: "wed", name: "혼인세액공제", kind: "세액공제", judge: (a) => (a.married !== "y" ? null : { first: "yes", again: "no" }[a.wed] || null), amount: () => "50만원",
    why: (a) => (a.wed === "again" ? "평생 한 번만 받을 수 있습니다." : "혼인신고한 해에 한 번 받습니다. 배우자도 처음이면 각자 받습니다. 2026년 혼인신고분까지 적용됩니다."), refs: [["G", 181]] },
  { id: "kidtax", name: "자녀세액공제", kind: "세액공제", item: "child", changed: true, judge: (a) => (!kidsN(a) ? null : kids9N(a) ? "yes" : "no"),
    amount: (a) => (kids9N(a) ? man(childTax(kids9N(a))) + (kids9N(a) === 4 ? " 이상" : "") : "1명 25만원, 2명 55만원"),
    why: () => `2026년 귀속은 ${Y.kidTax}(9세 이상)부터입니다. 2017년생은 대상에서 빠졌습니다.`, refs: [["L", "부분 3"], ["G", 182]] },
  { id: "born", name: "출생·입양 세액공제", kind: "세액공제", judge: (a) => (kidsN(a) && bornSum(a) ? "yes" : null), amount: (a) => man(bornSum(a)), why: () => "첫째 30만원, 둘째 50만원, 셋째 이상 70만원입니다. 순서는 가족관계등록부를 기준으로 합니다.", refs: [["G", 182]] },
  { id: "pen", name: "연금저축·IRP", kind: "세액공제", judge: (a) => (has(a, "pen") ? "yes" : null), amount: (a) => `납입액의 ${sal(a) <= 2 ? 15 : 12}%, 최대 ${man(sal(a) <= 2 ? 135 : 108)}`,
    why: () => "연금저축은 600만원, IRP를 합치면 900만원까지 인정합니다. 본인 납입분만 됩니다.", refs: [["G", 182], ["G", 183]] },
  { id: "ins", name: "보장성보험료", kind: "세액공제", judge: (a) => (has(a, "ins") ? "yes" : null), amount: () => "보험료의 12%, 최대 12만원", why: () => "본인이나 기본공제대상 가족이 피보험자인 보험만 됩니다. 장애인전용보험은 별도로 100만원까지 15%입니다.", refs: [["G", 6], ["G", 187]] },
  { id: "med", name: "의료비", kind: "세액공제", item: "medical", judge: (a) => (has(a, "med") ? "check" : null), amount: () => "총급여 3% 초과분의 15%",
    why: () => "가족의 나이와 소득을 따지지 않습니다. 난임시술은 30%, 미숙아·선천성이상아는 20%입니다.", check: () => ["의료비가 총급여의 3%를 넘는지", "실손보험금과 건강보험 환급금을 뺐는지", "미용·성형 비용과 건강기능식품을 뺐는지"], refs: [["G", 6], ["G", 187]] },
  { id: "edu", name: "교육비", kind: "세액공제", item: "education", changed: true, judge: (a) => (has(a, "eduMe") || has(a, "eduKid") ? "yes" : has(a, "eduFam") ? "check" : null), amount: () => "교육비의 15%",
    why: (a) => [has(a, "eduMe") && "본인은 대학원과 학자금대출 상환액까지 한도가 없습니다.",
      has(a, "eduKid") && "자녀는 취학 전·초중고 300만원, 대학생 900만원까지이고 2026년부터 자녀 소득을 따지지 않습니다. 9세 미만 또는 초등 2학년 이하의 예능학원·체육시설 비용도 됩니다.",
      has(a, "eduFam") && "배우자와 형제자매는 소득이 기준 이하여야 합니다.", "장학금이나 회사 지원금으로 낸 금액은 뺍니다."].filter(Boolean).join(" "),
    check: () => ["배우자·형제자매의 소득이 기준 이하인지", "대학원 교육비가 아닌지"], refs: [["L", "부분 2"], ["G", 187], ["G", 198]] },
  { id: "don", name: "종교단체·공익단체 기부금", kind: "세액공제", judge: (a) => (has(a, "don") ? "yes" : null), amount: () => "15%, 1천만원 초과분 30%", why: () => "소득 기준 이하인 가족이 낸 기부금도 합칠 수 있습니다. 종교단체는 근로소득금액의 10%까지입니다.", refs: [["G", 187], ["G", 205]] },
  { id: "home", name: "고향사랑기부금", kind: "세액공제", changed: true, judge: (a) => (has(a, "home") ? "yes" : null), amount: () => "10만원까지 100/110, 20만원까지 40%", why: () => "20만원 초과분은 15%입니다. 10만~20만원 구간의 공제율이 2026년부터 올랐습니다. 본인 기부분만 됩니다.", refs: [["L", "부분 4"], ["G", 205]] },
  { id: "pol", name: "정치자금 기부금", kind: "세액공제", judge: (a) => (has(a, "pol") ? "yes" : null), amount: () => "10만원까지 100/110, 초과분 15%", why: () => "본인 기부분만 됩니다. 3천만원을 넘는 금액은 25%입니다.", refs: [["G", 206]] },
  { id: "rent", name: "월세", kind: "세액공제", item: "rent", changed: true, judge: (a) => (a.live !== "rent" ? null : sal(a) > 4 || ownsHome(a) ? "no" : "check"),
    amount: (a) => `월세의 ${sal(a) <= 2 ? 17 : 15}%, 최대 ${man(sal(a) <= 2 ? 170 : 150)}`,
    why: (a) => (sal(a) > 4 ? "총급여 8천만원 이하만 받습니다. 월세를 현금영수증으로 처리하면 카드 공제는 받을 수 있습니다." : ownsHome(a) ? "12월 31일 현재 무주택 세대여야 합니다."
      : "연 월세 1,000만원까지 인정합니다. 이 금액은 카드 공제에서 빠집니다." + (a.apart === "y" ? " 2026년부터 다른 시·군·구에 사는 부부는 각자 받을 수 있고, 두 사람을 합쳐 1,000만원이 한도입니다." : "")),
    check: (a) => [kidsN(a) >= 3 ? "전용 100㎡ 이하이거나 기준시가 4억원 이하인지(자녀 3명 이상 기준)" : "전용 85㎡ 이하이거나 기준시가 4억원 이하인지", "계약서 주소로 전입신고를 했는지", "나 또는 기본공제대상 가족이 계약했는지"]
      .concat(a.apart === "y" ? ["배우자와 배우자가 함께 사는 가족도 모두 무주택인지"] : a.head === "y" ? [] : ["세대주가 월세·주택자금 공제를 받지 않는지"]), refs: [["L", "부분 5"], ["H", 27], ["H", 28]] },
  { id: "std", name: "표준세액공제", kind: "세액공제", judge: (a) => (["med", "eduMe", "eduKid", "eduFam", "ins", "don"].some((k) => has(a, k)) || ["rent", "loan", "mort"].includes(a.live) ? null : "check"), amount: () => "13만원",
    why: () => "건강보험료 등 특별소득공제, 보험료·의료비·교육비·기부금 공제, 월세 공제를 모두 신청하지 않을 때 받습니다.", check: () => ["건강·고용보험료 공제와 비교해 어느 쪽이 유리한지"], refs: [["G", 8], ["G", 188]] },
];

function fDocs(a) {
  const adult = a.married === "y" || a.parents === "y" || a.sib === "y";
  return [
    a.work === "moved" && ["전 회사 근로소득 원천징수영수증", "두 회사 급여를 합쳐 정산할 때 필요", ["G", 103]],
    (adult || kidsN(a) > 0) && ["가족관계증명서", "주민등록등본으로 가족관계가 확인되지 않을 때", null],
    a.married === "y" && a.wed === "first" && ["혼인관계증명서", "혼인세액공제", ["G", 181]],
    (a.dis || []).some((k) => k !== "over") && ["장애인증명서 또는 장애인등록증 사본", "장애인 추가공제", ["G", 117]],
    a.live === "rent" && !ownsHome(a) && sal(a) <= 4 && ["임대차계약서 사본, 주민등록등본, 월세 이체 내역", "월세 세액공제", ["H", 28]],
    a.live === "loan" && !ownsHome(a) && ["주택자금상환등증명서, 주민등록등본", "전세대출 공제", ["H", 11]],
    a.live === "mort" && a.homes !== "2" && ["장기주택저당차입금 이자상환증명서, 등기사항증명서, 주민등록등본", "주택담보대출 이자 공제", ["H", 17]],
    a.subs === "y" && sal(a) <= 3 && !ownsHome(a) && ["무주택확인서", `가입 은행에 ${Y.next}년 2월 말까지 제출`, ["G", 140]],
    has(a, "med") && ["안경·콘택트렌즈 구입 영수증", "간소화 자료에 없을 때, 1명당 50만원까지", ["G", 393]],
    has(a, "eduKid") && ["교복 구입·예능학원·체육시설 영수증", "간소화 자료에 없을 때", ["G", 393]],
    (has(a, "don") || has(a, "home")) && ["기부금영수증", "간소화 자료에 없을 때", ["G", 206]],
    has(a, "pol") && ["정치자금 기부금 영수증", "정치자금 세액공제", ["G", 206]],
    (a.sme === "y" || a.sme === "u") && ["중소기업 취업자 소득세 감면신청서", "아직 회사에 내지 않았을 때, 군 복무 청년은 병적증명서도", ["G", 171]],
  ].filter(Boolean);
}

function fCautions(a) {
  return [
    ownsHome(a) && a.homes === "0" && "내 집에 산다고 답했지만 집 수는 '없음'으로 골랐습니다. 결과는 집이 있는 것으로 계산했으니 '나' 단계의 답을 확인하세요.",
    a.married === "y" && a.spouseInc !== "y" && kidsN(a) > 0 && "맞벌이 부부가 같은 자녀를 둘 다 공제하면 안 됩니다. 자녀의 의료비·교육비·카드도 그 자녀를 공제받는 사람 쪽에서 반영합니다.",
    a.parents === "y" && a.parentsInc !== "n" && "형제자매가 같은 부모님을 함께 공제하면 안 됩니다. 부모님이 올해 부동산을 팔았거나 퇴직금을 받았다면 소득 기준을 다시 확인하세요.",
    (a.spouseInc === "n" && a.married === "y" || (a.parents === "y" && a.parentsInc === "n")) && "소득 기준을 넘는 가족의 보험료·카드·기부금은 공제되지 않습니다. 내가 낸 의료비는 됩니다.",
    a.work !== "full" && "보험료·의료비·교육비·카드·주택자금·월세는 근무한 기간에 쓴 금액만 공제됩니다.",
    has(a, "med") && "실손보험금을 받은 의료비는 그만큼 빼야 합니다.",
    a.sib === "y" && has(a, "card") && "형제자매 명의 카드는 기본공제를 받아도 카드 공제에 넣을 수 없습니다.",
  ].filter(Boolean);
}

function fPrep(a) {
  const adult = (a.married === "y") || a.parents !== "n" || a.sib === "y";
  return [
    (adult || kidsN(a) > 0) && ["간소화가 열리기 전", "가족 자료제공 동의 받기", [
      adult && "성인 가족은 홈택스나 손택스에서 본인 인증으로 직접 동의합니다. 인증 수단이 없으면 신분증 사본을 붙여 온라인이나 팩스(1544-7020)로 신청합니다.",
      kidsN(a) > 0 && `19세 미만 자녀(${Y.minor})는 동의 없이 내 인증서로 신청하면 됩니다.`], [["G", 396], ["G", 397], ["G", 398]]],
    [`${Y.next}년 1월 15일부터`, "간소화 자료 내려받기", [
      "홈택스 → 장려금·연말정산·기부금 → 연말정산간소화 → 소득·세액공제 자료 조회에서 PDF로 받습니다.",
      a.work !== "full" && "조회할 때 근무한 달만 체크합니다." + (a.work === "moved" ? " 전 회사에서 일한 달도 포함합니다." : ""),
      "파일 이름과 비밀번호 설정은 회사 안내를 따릅니다."], [["G", 394], ["G", 395], ["G", 396]]],
    ["회사가 정한 날까지", "회사에 제출하기", ["소득·세액공제신고서, 간소화 PDF, 위의 추가 서류를 함께 냅니다."], [["G", 188]]],
    ["빠뜨렸다면", "나중에 돌려받기", [`${Y.next}년 5월 종합소득세 신고로 추가 공제를 받을 수 있고, 그 뒤에는 5년 안에 경정청구를 할 수 있습니다.`], [["G", 282]]],
  ].filter(Boolean);
}

/* ============================================================ 화면 */
const F = { step: -1, a: {} }; // step: -1 시작, 0~3 질문, 4 결과
const F_KEY = "finder" + Y.year;

function fSave() { try { sessionStorage.setItem(F_KEY, JSON.stringify(F)); } catch (e) { /* 저장 안 돼도 무관 */ } }
const fQs = (s) => F_STEPS[s].qs.filter((q) => !q.when || q.when(F.a));
const fOpts = (q) => (typeof q.opts === "function" ? q.opts(F.a) : q.opts);
const fMissing = (s) => fQs(s).filter((q) => q.type !== "many" && !fOpts(q).some(([v]) => v === F.a[q.id]));

/* 앞 답이 바뀌어 더는 묻지 않는 질문의 답은 지운다 */
function fClean() {
  for (const st of F_STEPS) for (const q of st.qs) {
    if (q.when && !q.when(F.a)) { delete F.a[q.id]; continue; }
    if (q.type !== "many" && F.a[q.id] !== undefined && !fOpts(q).some(([v]) => v === F.a[q.id])) delete F.a[q.id];
  }
}

function fEvaluate(a) {
  return F_RULES.map((r) => ({ r, s: r.judge(a) })).filter((x) => x.s);
}

const fRefs = (refs) => refs.map(([d, p]) => `<details class="ref"><summary>${esc(C.DOC_TITLES[d])} ${esc(locText(p))}</summary><div class="hit-snip">${esc(pageText(d, p) || "(원문을 찾지 못했습니다)")}</div></details>`).join("");

function fStepper() {
  const names = F_STEPS.map((s) => s.title).concat("결과");
  const reach = F_STEPS.findIndex((_, i) => fMissing(i).length);
  const max = reach < 0 ? 4 : reach;
  return `<nav class="steps" aria-label="진행 단계">${names.map((n, i) =>
    `<button type="button" data-go="${i}" ${i > max ? "disabled" : ""} ${i === F.step ? 'aria-current="step"' : ""}><span class="num">${i + 1}</span>${n}</button>`).join("")}</nav>`;
}

const F_NEWS = [
  ["자녀세액공제", "8세 이상", "9세 이상(2016.12.31. 이전 출생), 2017년생 제외", "부분 3"],
  ["카드 공제 기본 한도", "300만원 / 250만원", "자녀 1명 350만 / 275만원, 2명 이상 400만 / 300만원", "부분 6"],
  ["월세 세액공제", "세대당 한 명", "다른 시·군·구에 사는 부부는 각자, 합산 1,000만원 한도", "부분 5"],
  ["월세 대상 주택", "85㎡ 이하", "자녀 3명 이상이면 100㎡ 이하", "부분 5"],
  ["자녀 교육비", "자녀 소득 100만원 이하", "소득 요건 폐지", "부분 2"],
  ["예능학원·체육시설", "취학 전 아동", "9세 미만 또는 초등 2학년 이하까지", "부분 2"],
  ["고향사랑기부금", "10만원 초과 15%", "10만~20만원 구간 40%", "부분 4"],
  ["보육수당 비과세", "월 20만원", "자녀 1명당 월 20만원", "부분 1"],
];

function fIntro() {
  return `<section class="board"><p class="board-h">${Y.year}년 귀속 · ${Y.next}년 초 연말정산</p>
      <h2>내가 받을 수 있는 공제 찾기</h2>
      <p class="board-s">나, 가족, 집, 지출을 차례로 고르면 받을 수 있는 공제와 챙길 서류를 정리해 드립니다. 답은 이 기기에만 잠시 저장되고 어디에도 보내지 않습니다.</p>
      <button type="button" class="btn-w" data-go="0">${Object.keys(F.a).length ? "이어서 답하기" : "시작하기"}</button></section>
    <section class="card"><h2>${Y.year}년에 달라진 것</h2>
      <div class="tbl"><table><thead><tr><th>항목</th><th>2025년</th><th>2026년</th></tr></thead><tbody>${F_NEWS.map(([n, o, w]) =>
        `<tr><th scope="row">${n}</th><td>${o}</td><td class="new">${w}</td></tr>`).join("")}</tbody></table></div>
      <p class="hint">카드 한도는 총급여 7천만원 이하 / 초과 순서입니다. 근거: ${esc(C.DOC_TITLES.L)}</p></section>`;
}

function fQuestions() {
  const s = F_STEPS[F.step];
  return `${fStepper()}<section class="card"><h2>${s.title}</h2><p class="hint">${esc(s.note)}</p>${fQs(F.step).map((q) => {
    const many = q.type === "many";
    return `<fieldset class="fq" id="fq-${q.id}"><legend>${esc(q.q)}</legend>${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ""}<div class="opts">${fOpts(q).map(([v, lb]) => {
      const on = many ? (F.a[q.id] || []).includes(v) : F.a[q.id] === v;
      return `<button type="button" class="opt" data-q="${q.id}" data-v="${v}" aria-pressed="${on}">${esc(lb)}</button>`;
    }).join("")}</div></fieldset>`;
  }).join("")}
    <p class="warn" id="f-warn" role="alert"></p>
    <div class="acts"><button type="button" class="btn-l" data-go="${F.step - 1}">이전</button><button type="button" class="btn" data-next="1">${F.step === 3 ? "결과 보기" : "다음"}</button></div></section>`;
}

function fMemo(res) {
  const a = F.a, names = (s) => res.filter((x) => x.s === s).map((x) => x.r.name).join(", ") || "없음";
  const picked = F_STEPS.flatMap((st, i) => fQs(i)).map((q) => {
    const v = [].concat(F.a[q.id] || []);
    return v.length ? `- ${q.q} ${fOpts(q).filter(([k]) => v.includes(k)).map(([, lb]) => lb).join(", ")}` : "";
  }).filter(Boolean);
  const docs = fDocs(a).map((d) => "- " + d[0]);
  return [`[${Y.year}년 귀속 연말정산 메모]`, "", "받을 수 있음: " + names("yes"), "확인 필요: " + names("check"), "", "내 상황", ...picked, "", "따로 챙길 서류", ...(docs.length ? docs : ["- 없음"]), "",
    "직접 답한 내용으로 정리한 예상 결과이며, 실제 공제는 증빙과 세부 요건에 따라 달라집니다."].join("\n");
}

function fResult() {
  const res = fEvaluate(F.a), pick = (s) => res.filter((x) => x.s === s);
  const row = ({ r, s }) => `<details class="res"><summary><span class="res-n">${esc(r.name)}${r.changed ? '<span class="tag">2026년 변경</span>' : ""}<small>${r.kind}</small></span><span class="res-a num">${s === "no" ? "" : esc(r.amount(F.a))}</span></summary>
    <div class="res-b"><p>${esc(r.why(F.a))}</p>${s === "check" && r.check ? `<p class="lb">확인할 것</p><ul>${r.check(F.a).map((c) => `<li>${esc(c)}</li>`).join("")}</ul>` : ""}
    ${r.item ? `<button type="button" class="btn-l" data-item="${r.item}">요건 하나씩 확인</button>` : ""}<p class="lb">근거</p>${fRefs(r.refs)}</div></details>`;
  const block = (title, note, rows) => (rows.length ? `<section class="card"><h2>${title}</h2><p class="hint">${note}</p><div class="list">${rows.map(row).join("")}</div></section>` : "");
  const docs = fDocs(F.a), cau = fCautions(F.a), ref = (x) => (x ? ` <span class="src">${esc(C.DOC_TITLES[x[0]])} ${esc(locText(x[1]))}</span>` : "");
  return `${fStepper()}<section class="board"><p class="board-h">${Y.year}년 귀속 예상 결과</p>
      <div class="hero"><div><b class="num">${pick("yes").length}</b><span>받을 수 있음</span></div><div><b class="num">${pick("check").length}</b><span>조건 확인</span></div><div><b class="num">${docs.length}</b><span>따로 챙길 서류</span></div></div>
      <p class="board-s">소득공제는 세금을 매기는 소득을 줄이고, 세액공제는 세금에서 바로 뺍니다. 줄어드는 금액은 내야 할 세금을 넘지 않습니다.</p></section>
    ${cau.length ? `<section class="card"><h2>주의할 점</h2><ul class="cau">${cau.map((c) => `<li>${esc(c)}</li>`).join("")}</ul></section>` : ""}
    ${block("받을 수 있는 공제", "답한 내용으로는 기본 요건이 맞습니다. 항목을 누르면 이유와 근거가 열립니다.", pick("yes"))}
    ${block("조건을 확인할 공제", "항목을 열어 남은 조건을 확인하세요.", pick("check"))}
    ${block("받기 어려운 공제", "항목을 누르면 이유가 열립니다.", pick("no"))}
    ${block("자동으로 반영되는 공제", "따로 할 일이 없습니다.", pick("auto"))}
    <section class="card"><h2>챙길 서류</h2>${docs.length ? `<div class="tbl"><table><thead><tr><th>서류</th><th>필요한 때</th></tr></thead><tbody>${docs.map(([n, w, r]) => `<tr><th scope="row">${esc(n)}</th><td>${esc(w)}${ref(r)}</td></tr>`).join("")}</tbody></table></div>` : `<p>간소화 자료 외에 따로 챙길 서류가 없습니다.</p>`}</section>
    <section class="card"><h2>준비 순서</h2><ol class="prep">${fPrep(F.a).map(([w, t, b, r]) => `<li><span class="hint-in">${esc(w)}</span><b>${esc(t)}</b>${b.filter(Boolean).map((x) => `<p>${esc(x)}</p>`).join("")}<span class="src">${r.map(([d, p]) => `${esc(C.DOC_TITLES[d])} ${esc(locText(p))}`).join(", ")}</span></li>`).join("")}</ol></section>
    <section class="card"><h2>전달 메모</h2><p class="hint">회사 담당자나 세무사에게 보낼 때 쓰세요. 답한 가족·소득 정보가 들어 있으니 받는 사람을 확인하고 보내세요.</p>
      <textarea id="f-memo" rows="12" readonly aria-label="전달 메모">${esc(fMemo(res))}</textarea>
      <div class="acts"><button type="button" class="btn" data-copy="1">메모 복사</button><button type="button" class="btn-l" data-print="1">결과 인쇄</button><button type="button" class="btn-l" data-reset="1">처음부터 다시</button><span id="f-copied" role="status"></span></div></section>`;
}

function fRender(top) {
  $("#finder").innerHTML = F.step < 0 ? fIntro() : F.step > 3 ? fResult() : fQuestions();
  fSave();
  if (top) window.scrollTo(0, 0);
}

function fGo(n) { F.step = Math.max(-1, Math.min(4, n)); fRender(true); }

function onFinderClick(e) {
  const b = e.target.closest("button");
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.go !== undefined) fGo(+d.go);
  else if (d.q) {
    const q = F_STEPS[F.step].qs.find((x) => x.id === d.q);
    if (q.type === "many") {
      const cur = F.a[d.q] || [];
      F.a[d.q] = cur.includes(d.v) ? cur.filter((v) => v !== d.v) : cur.concat(d.v);
    } else F.a[d.q] = d.v;
    fClean(); fRender();
    const again = document.querySelector(`#finder [data-q="${d.q}"][data-v="${d.v}"]`);
    if (again) again.focus({ preventScroll: true });
  } else if (d.next) {
    const miss = fMissing(F.step);
    if (!miss.length) { fGo(F.step + 1); return; }
    $("#f-warn").textContent = `아직 고르지 않은 질문이 ${miss.length}개 있습니다.`;
    document.querySelectorAll(".fq").forEach((el) => el.classList.toggle("miss", miss.some((q) => "fq-" + q.id === el.id)));
    $("#fq-" + miss[0].id).scrollIntoView({ block: "center" });
  } else if (d.item) { showTab("check"); pickItem(d.item); }
  else if (d.print) window.print();
  else if (d.reset) { if (confirm("답한 내용을 모두 지우고 처음부터 다시 할까요?")) { F.a = {}; fGo(-1); } }
  else if (d.copy) {
    const t = $("#f-memo"), done = (ok) => { $("#f-copied").textContent = ok ? "복사했습니다." : "복사하지 못했습니다. 메모를 직접 선택해 복사하세요."; };
    const old = () => { t.select(); try { done(document.execCommand("copy")); } catch (err) { done(false); } };
    if (navigator.clipboard && window.isSecureContext) navigator.clipboard.writeText(t.value).then(() => done(true), old); else old();
  }
}

function finderInit() {
  try {
    const s = JSON.parse(sessionStorage.getItem(F_KEY));
    if (s && s.a) { F.a = s.a; F.step = s.step; fClean(); }
    const bad = F_STEPS.findIndex((_, i) => fMissing(i).length);
    if (bad >= 0 && F.step > bad) F.step = bad;
  } catch (e) { /* 처음부터 시작 */ }
  $("#finder").addEventListener("click", onFinderClick);
  fRender();
}
