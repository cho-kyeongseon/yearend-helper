"""checklist.py · faq.py · index/chunks.json 을 웹페이지(web/)가 읽는 데이터로 바꾼다.

사용법:  python build_web.py
Vercel에서는 배포할 때마다 이 스크립트가 자동으로 실행된다 (vercel.json 참고).
Python 기본 기능만 사용하므로 별도 설치가 필요 없다.
"""
import json
import shutil
from pathlib import Path

import checklist
import faq

ROOT = Path(__file__).resolve().parent
WEB = ROOT / "web"
DATA = WEB / "data"
SINGLE = ROOT / "연말정산 도우미.html"


def build_single() -> None:
    """web/ 의 화면·스타일·코드·데이터를 합쳐 더블클릭으로 바로 열리는 HTML 한 파일을 만든다."""
    html = (WEB / "index.html").read_text(encoding="utf-8")
    css = (WEB / "style.css").read_text(encoding="utf-8")
    finder = (WEB / "finder.js").read_text(encoding="utf-8")
    js = (WEB / "app.js").read_text(encoding="utf-8")
    data = {name: json.loads((DATA / f"{name}.json").read_text(encoding="utf-8")) for name in ("content", "chunks")}
    # "<" 를 이스케이프해 자료 안의 글자가 태그로 읽히지 않게 한다
    embedded = json.dumps(data, ensure_ascii=False).replace("<", "\\u003c")
    parts = {
        '<link rel="stylesheet" href="style.css">': f"<style>\n{css}\n</style>",
        '<script src="finder.js"></script>': f"<script>window.EMBEDDED = {embedded};</script>\n<script>\n{finder}\n</script>",
        '<script src="app.js"></script>': f"<script>\n{js}\n</script>",
    }
    for tag, body in parts.items():
        if html.count(tag) != 1:
            raise ValueError(f"web/index.html 에서 {tag} 를 찾지 못했습니다.")
        html = html.replace(tag, body)
    SINGLE.write_text(html, encoding="utf-8")


def main() -> None:
    checklist.validate()
    faq.validate()
    DATA.mkdir(parents=True, exist_ok=True)

    content = {
        "DOCS": checklist.DOCS,
        "DOC_TITLES": checklist.DOC_TITLES,
        "GROUPS": checklist.GROUPS,
        "ITEMS": checklist.ITEMS,
        "SUMMARY": checklist.SUMMARY,
        "KEYWORDS": {k: {"words": words, "weight": w} for k, (words, w) in checklist.KEYWORDS.items()},
        "FAQS": faq.FAQS,
        "POPULAR": faq.POPULAR,
        "CASE_LABELS": faq.CASE_LABELS,
    }
    (DATA / "content.json").write_text(json.dumps(content, ensure_ascii=False), encoding="utf-8")
    shutil.copy2(ROOT / "index" / "chunks.json", DATA / "chunks.json")
    build_single()
    print(f"웹 데이터 생성 완료: 항목 {len(checklist.ITEMS)}개, FAQ {len(faq.FAQS)}개 -> {DATA}")
    print(f"한 파일 HTML 생성 완료 -> {SINGLE}")


if __name__ == "__main__":
    main()
