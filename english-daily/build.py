#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""English Daily Studio — 오늘의 3문장 데이터 빌더.

세 앱의 원본 데이터를 그대로 읽어(복사·요약 없이) 하나의 문장 풀로 묶고,
app.template.html 의  /*__EDS_DATA__*/  자리에 넣어 index.html 을 만듭니다.

  ① 소리튠 여행·실전 : ../soritune-video/data.json            (원본 4편)
  ② 유창한 영어회화 1: ../fluent-english/assets/data/parts.js  (107장 공식)
  ③ Echo & Recall    : ../echo-recall/index.html              (3트랙 30카드)

사용: python3 build.py      (english-daily/ 안에서 실행, 표준 라이브러리만 사용)
"""
import json
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
RADAR = os.path.dirname(HERE)


def load_soritune():
    path = os.path.join(RADAR, "soritune-video", "data.json")
    src = json.load(open(path, encoding="utf-8"))
    out = []
    for v in src["videos"].values():
        for s in v.get("sentences", []):
            en, ko = (s.get("en") or "").strip(), (s.get("ko") or "").strip()
            if not en or not ko:
                continue
            out.append({
                "id": "sori:" + s["id"],
                "en": en,
                "ko": ko,
                "tag": s.get("cat") or "",
                "tip": "소리튠 영상 구간 " + ("%d:%02d" % (int(s["start"]) // 60, int(s["start"]) % 60)),
            })
    return out


def load_fluent():
    path = os.path.join(RADAR, "fluent-english", "assets", "data", "parts.js")
    raw = open(path, encoding="utf-8").read()
    start = raw.index("window.FE_PARTS")
    body = raw[raw.index("=", start) + 1:].strip().rstrip(";")
    parts = json.loads(body)
    out = []
    for p in parts:
        for ch in p.get("chapters", []):
            for i, row in enumerate(ch.get("I", [])):
                if not row or len(row) < 2:
                    continue
                ko, en = (row[0] or "").strip(), (row[1] or "").strip()
                if not en or not ko:          # 공식(q)만 있는 문장을 씁니다
                    continue
                if len(en) > 84:              # 초보자가 한 번에 따라 말하기엔 긴 문장은 제외
                    continue
                out.append({
                    "id": "flu:%d-%d" % (ch["n"], i + 1),
                    "en": en,
                    "ko": ko,
                    "tag": "%d장" % ch["n"],
                    "tip": ch.get("t") or "",
                })
    return out


def scan_blocks(text, open_ch, close_ch, start=0):
    """따옴표/템플릿 문자열을 건너뛰며 짝이 맞는 괄호 블록의 끝 위치를 찾습니다."""
    depth = 0
    i, n = start, len(text)
    in_str, esc = None, False
    while i < n:
        c = text[i]
        if in_str:
            if esc:
                esc = False
            elif c == "\\":
                esc = True
            elif c == in_str:
                in_str = None
        elif c in "'\"`":
            in_str = c
        elif c == open_ch:
            depth += 1
        elif c == close_ch:
            depth -= 1
            if depth == 0:
                return i
        i += 1
    return -1


def str_fields(obj_text):
    """{ id: 'd1', ko: '...' } 카드 객체에서 작은따옴표 문자열 필드만 뽑습니다."""
    out = {}
    for m in re.finditer(r"([A-Za-z_$][\w$]*)\s*:\s*'((?:[^'\\]|\\.)*)'", obj_text):
        val = re.sub(r"\\(['\"\\])", r"\1", m.group(2))
        out[m.group(1)] = val
    return out


def load_echo():
    path = os.path.join(RADAR, "echo-recall", "index.html")
    raw = open(path, encoding="utf-8").read()
    tr_start = raw.index("const TRACKS")
    out = []
    names = {}
    # 트랙 키 → 한글 이름 (key: 'daily' 와 name: '일상회화' 쌍)
    for m in re.finditer(r"key:\s*'([a-z]+)'[^}]{0,320}?name:\s*'([^']+)'", raw[tr_start:tr_start + 30000]):
        names[m.group(1)] = m.group(2)
    names.update({"daily": "일상회화", "travel": "여행영어", "biz": "비즈니스", "business": "비즈니스"})
    pos = tr_start
    track_no = 0
    while True:
        k = raw.find("cards: [", pos)
        if k < 0:
            break
        start = k + len("cards: ")
        end = scan_blocks(raw, "[", "]", start)
        if end < 0:
            break
        cards_text = raw[start:end + 1]
        # 이 cards 배열이 속한 트랙 이름 — 앞쪽에서 가장 가까운 key: '...'
        prev = raw[max(tr_start, k - 1500):k]
        keys = re.findall(r"key:\s*'([a-z]+)'", prev)
        tkey = keys[-1] if keys else str(track_no)
        tname = names.get(tkey) or tkey
        i = 0
        while i < len(cards_text):
            if cards_text[i] == "{":
                j = scan_blocks(cards_text, "{", "}", i)
                if j < 0:
                    break
                f = str_fields(cards_text[i:j + 1])
                if f.get("id") and f.get("en") and f.get("ko"):
                    en = re.sub(r"\*\*", "", f["en"])
                    en = re.sub(r"\s*/\s*", " ", en).strip()
                    en = re.sub(r"\s+", " ", en)
                    out.append({
                        "id": "echo:" + f["id"],
                        "en": en,
                        "ko": f["ko"],
                        "kl": "상황",
                        "tag": tname,
                        "tip": (f.get("tag") or "") + (" · " + f["hint"] if f.get("hint") else ""),
                    })
                i = j + 1
            else:
                i += 1
        pos = end + 1
        track_no += 1
    if len(out) < 10:
        raise SystemExit("echo-recall 카드 추출 실패: %d개" % len(out))
    return out


def main():
    pools = {"sori": load_soritune(), "flu": load_fluent(), "echo": load_echo()}
    data = {
        "builtAt": "2026-12-11",
        "pools": pools,
        "sources": [
            {"key": "sori", "name": "소리튠 여행·실전", "app": "../soritune-video/",
             "desc": "소리튠 해외여행 영어 원본 4편", "count": len(pools["sori"])},
            {"key": "flu", "name": "유창한 영어회화 1 공식", "app": "../fluent-english/",
             "desc": "교재 107장 공식 대입 문장", "count": len(pools["flu"])},
            {"key": "echo", "name": "Echo & Recall 회상", "app": "../echo-recall/",
             "desc": "일상·여행·비즈니스 3트랙 카드", "count": len(pools["echo"])},
        ],
    }
    payload = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    json.dump(data, open(os.path.join(HERE, "data.json"), "w", encoding="utf-8"),
              ensure_ascii=False, indent=1)

    tpl = open(os.path.join(HERE, "app.template.html"), encoding="utf-8").read()
    if "/*__EDS_DATA__*/" not in tpl:
        raise SystemExit("app.template.html 에 /*__EDS_DATA__*/ 자리표시자가 없습니다")
    html = tpl.replace("/*__EDS_DATA__*/", payload)
    open(os.path.join(HERE, "index.html"), "w", encoding="utf-8").write(html)
    print("pools:", {k: len(v) for k, v in pools.items()})
    print("data.json %.1f KB · index.html %.1f KB" % (
        os.path.getsize(os.path.join(HERE, "data.json")) / 1024,
        os.path.getsize(os.path.join(HERE, "index.html")) / 1024))


if __name__ == "__main__":
    main()
