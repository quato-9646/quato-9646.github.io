"""形の評価(くっつき一向聴など)・場況の読み(他家の色の偏りで受け入れを補正)・安牌確保の目安をまとめる。
学習モデルとは別に、手牌と河から数えて言葉にする。推測を含むものは、そう書く。"""
from mjcommon import NAMES
from rules import SEAT_NAMES, SAFE_MAX_LEVEL, shanten, _group_options, _merge
import reasons

SUIT = ["萬子", "筒子", "索子"]
F_NOT_HOLD = 0.35          # 「持っていなさそう」な他家が、その牌を持っている確からしさ(1が普通)


def _nmelds(ev):
    return int(round(float(ev["x"][6].sum()) / 3))


def _after(ev, t):
    c = [int(v) for v in ev["x"][0]]
    c[t] -= 1
    return c


def _states(c):
    s = _group_options(tuple(c[0:9]), True)
    for lo in (9, 18):
        s = _merge(s, _group_options(tuple(c[lo:lo + 9]), True))
    return _merge(s, _group_options(tuple(c[27:34]), False))


FORM_TEXT = {
    "kuttsuki": ("くっつきの一向聴", "3面子と雀頭がそろい、浮き牌が2枚ある形です。浮き牌が両面などにくっつくと聴牌になり、受け入れが広いのが特徴です。"),
    "kanzen": ("完全一向聴", "2面子・2搭子・雀頭がそろった形です。聴牌の形は固まっていますが、受け入れは狭めになりやすい形です。"),
    "atama": ("雀頭なしの一向聴", "3面子と搭子がありますが、雀頭がありません。雀頭ができると聴牌になる形です。"),
    "other": ("搭子が多めの一向聴", "搭子が多く、面子が足りない形です。面子ができるかどうかで進みます。"),
}


def form_labels(ev, t):
    """tを切った後の手が一向聴のとき、形の種類(複数あり得る)を返す。一向聴でなければ空。"""
    c = _after(ev, t)
    nm = _nmelds(ev)
    labels = []
    for m, tt, p in _states(c):
        mm = m + nm
        if 8 - 2 * mm - min(tt, 4 - mm) - p != 1:
            continue
        if mm == 3 and tt == 0 and p == 1:
            labels.append("kuttsuki")
        elif mm == 2 and tt >= 2 and p == 1:
            labels.append("kanzen")
        elif mm == 3 and tt >= 1 and p == 0:
            labels.append("atama")
        else:
            labels.append("other")
    order = ["kuttsuki", "kanzen", "atama", "other"]
    return [k for k in order if k in labels]


def shape_word(total):
    return "好形寄り(受け入れが広い)" if total >= 28 else "愚形寄り(受け入れが狭い)" if total <= 16 else "ふつうの形"


def form_card(ev, a, ai, shown, r_label):
    """一向聴のとき、形の種類と受け入れの広さを言葉にする。"""
    tiles = [a] if a == ai or ev["x"][0][ai] <= 0 else [ai, a]
    nm = _nmelds(ev)
    rows = []
    for t in tiles:
        if ev["x"][0][t] <= 0:
            continue
        if shanten(_after(ev, t), nm) != 1:
            continue
        labs = form_labels(ev, t)
        n, total, _ = reasons.ukeire(ev, t)
        rows.append((t, labs, n, total))
    if not rows:
        return None
    key = ("form", r_label)
    if a == ai and key in shown:                    # 推奨と同じ打牌のときは、局の最初の1回だけ出す
        return None
    shown.add(key)
    lines = []
    for t, labs, n, total in rows:
        who = "AIの推奨 " if (t == ai and a != ai) else "あなたの打牌 " if a != ai else ""
        names = "・".join(FORM_TEXT[k][0] for k in labs) or "一向聴"
        lines.append(f"{who}{NAMES[t]}切り: {names}。受け入れ{n}種{total}枚で、{shape_word(total)}です。")
    first = rows[0][1]
    if first:
        lines.append(FORM_TEXT[first[0]][1])
    if len(rows) == 2 and rows[0][1] and rows[1][1] and rows[0][1][0] != rows[1][1][0]:
        lines.append("形が違う一向聴どうしの比べです。速さ(受け入れ)が欲しいか、打点や待ちの形を優先するかで、選び方が変わります。")
    return {"h": "形の評価(一向聴)", "t": lines}


# ---------------------------------------------------------------
# 他家の色の偏り(上を切っている=下を持っていそう)
# ---------------------------------------------------------------
def side_reads(viz, me):
    """他家ごと・色ごとに、手出しで切った牌が上(6〜9)か下(1〜4)に偏っているかを返す。
    戻り値: [(席, 色, 'high'|'low', 枚数)] 。偏っている側は「持っていなさそうな側」。"""
    out = []
    for k in range(4):
        if k == me:
            continue
        cnt = [[0, 0] for _ in range(3)]          # 色ごとの [下(1〜4), 上(6〜9)]
        for e in viz["rivers"][k]:
            t = e[0]
            if e[4] or t >= 27:
                continue
            n = t % 9
            if n <= 3:
                cnt[t // 9][0] += 1
            elif n >= 5:
                cnt[t // 9][1] += 1
        for s in range(3):
            lo, hi = cnt[s]
            if lo + hi >= 3 and lo == 0 and hi >= 3:
                out.append((k, s, "high", hi))
            elif lo + hi >= 3 and hi == 0 and lo >= 3:
                out.append((k, s, "low", lo))
    return out


def _not_hold_tiles(side):
    k, s, zone, _ = side
    rng = range(5, 9) if zone == "high" else range(0, 4)
    return {s * 9 + n for n in rng}


def effective(ev, tiles, flagged):
    """受け入れの牌 tiles の、山に残る見込みの枚数。flagged は、その牌を持っていなさそうな他家の人数の表。"""
    x = ev["x"]
    vis = reasons._visible(x)
    unseen = sum(max(0, 4 - v) for v in vis)
    wall = max(5, unseen - 39)
    base = wall / (wall + 39.0)
    eff0 = eff = 0.0
    for u in tiles:
        r = max(0, 4 - vis[u])
        eff0 += r * base
        f = [F_NOT_HOLD] * flagged.get(u, 0) + [1.0] * (3 - flagged.get(u, 0))
        eff += r * wall / (wall + 13.0 * sum(f))
    return eff0, eff


def side_card(ev, me, a, ai, shown):
    """他家の色の偏りの読みと、それを加味した受け入れの見込み。"""
    if ev["junme"] < 6:
        return None
    sides = side_reads(ev["viz"], me)
    if not sides:
        return None
    lines = []
    for sd in sides:
        k, s, zone, n = sd
        key = ("side", k, s, zone)
        who = SEAT_NAMES[(k - me) % 4]
        if key not in shown:
            shown.add(key)
            up = zone == "high"
            lines.append(f"{who}は{SUIT[s]}の{'上(6〜9)' if up else '下(1〜4)'}を手出しで{n}枚切っていて、"
                         f"{SUIT[s]}の{'下(1〜4)' if up else '上(6〜9)'}を持っていそうです(推測)。")
    flagged = {}
    for sd in sides:
        for u in _not_hold_tiles(sd):
            flagged[u] = flagged.get(u, 0) + 1
    for t in ([a] if a == ai else [ai, a]):
        if ev["x"][0][t] <= 0:
            continue
        n, total, tiles = reasons.ukeire(ev, t)
        hit = [u for u in tiles if u in flagged]
        if not hit:
            continue
        eff0, eff = effective(ev, tiles, flagged)
        if eff - eff0 >= 1.0:
            names = "・".join(NAMES[u] for u in hit)
            who = "AIの推奨 " if (t == ai and a != ai) else "あなたの打牌 " if a != ai else ""
            lines.append(f"{who}{NAMES[t]}切りの受け入れのうち{names}は、持っていなさそうな他家がいるため、"
                         f"山に残りやすいと見られます。山にある見込みは、単純計算の約{eff0:.0f}枚より多く、約{eff:.0f}枚です(推測)。")
    return {"h": "場況の読み(他家の色の偏り)", "t": lines} if lines else None


# ---------------------------------------------------------------
# 安牌確保・押し引きの目安
# ---------------------------------------------------------------
def perfect_safe(ev, hand_after):
    """リーチが無いときの完全安牌: 3人全員の現物、または自分以外に出尽くした字牌。"""
    x = ev["x"]
    vis = reasons._visible(x)
    out = []
    for u in range(34):
        if hand_after[u] <= 0:
            continue
        if all(x[9 + k][u] > 0 for k in (1, 2, 3)):
            out.append(u)
        elif u >= 27 and vis[u] >= 4:
            out.append(u)
    return out


def safety_card(ev, a, shown, r_label):
    """安牌の確保と、押し引きの目安(一般的な定石)。出すのは、注意が要る場面だけ。"""
    x, f = ev["x"], ev["f"]
    if f[0] or x[0][a] <= 0:
        return None
    nm = _nmelds(ev)
    after = _after(ev, a)
    sh = shanten(after, nm)
    riichi = [k for k in (1, 2, 3) if f[k]]
    lines = []
    if not riichi:
        if sh != 1 or ev["junme"] < 5 or ("anpai", r_label) in shown:
            return None
        if perfect_safe(ev, after):
            return None
        n, total, _ = reasons.ukeire(ev, a)
        shown.add(("anpai", r_label))
        form = "好形寄りの一向聴" if total >= 28 else "一向聴"
        lines.append(f"{form}ですが、完全安牌(3人全員の現物や、出尽くした字牌)が手牌にありません。")
        lines.append("このまま進むと、他家からリーチが来たときに降りるための牌がなく、危険牌を切り続けることになります。"
                     "余裕があるときは、現物や字牌を1枚残しておくと、攻めも降りも選べます。")
        return {"h": "安牌確保の目安", "t": lines}
    lv = [int(x[13][u]) - 1 for u in range(34) if after[u] > 0]
    safe_n = sum(1 for v in lv if v <= SAFE_MAX_LEVEL)
    act_level = int(x[13][a]) - 1
    if sh >= 2 and act_level >= 3:
        lines.append(f"{shanten_word(sh)}でリーチを受けている場面で、{NAMES[a]}は{reasons.LEVEL_NAMES[act_level]}です。"
                     "2向聴以上でリーチを受けたら、原則は降りです。現物、スジ、字牌の順に、安全な牌から切るのが基本です。")
    elif sh == 1 and safe_n <= 1:
        lines.append(f"一向聴で押す手でも、切った後の手に安全牌(現物・スジ)が{safe_n}枚しかありません。"
                     "一向聴の押しは、好形で打点が高いときに限り、安全牌が残っているうちが目安です。")
    else:
        return None
    return {"h": "押し引きの目安", "t": lines}


def shanten_word(sh):
    return f"{sh}向聴"


def cards(ev, me, a, ai, shown, r_label):
    out = []
    try:
        c = form_card(ev, a, ai, shown, r_label)
        if c:
            out.append(c)
        c = safety_card(ev, a, shown, r_label)
        if c:
            out.append(c)
        c = side_card(ev, me, a, ai, shown)
        if c:
            out.append(c)
    except Exception:
        import os
        if os.environ.get("ZIDA_DEBUG"):
            raise
    return out
