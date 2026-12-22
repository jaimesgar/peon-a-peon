# Lee el CSV de problemas de Lichess (zstd) por stdin y elige un subconjunto para principiantes.
import sys, csv, io, json, random, zstandard
THEMES = ['hangingPiece','fork','pin','skewer','discoveredAttack','doubleCheck','backRankMate','mateIn1','mateIn2','mateIn3',
          'attackingF2F7','capturingDefender','deflection','attraction','trappedPiece','pawnEndgame','promotion','rookEndgame',
          'advancedPawn','sacrifice','opening','middlegame','endgame','short','oneMove']
TI = {t:i for i,t in enumerate(THEMES)}
PER_THEME, PER_BUCKET_ANY = 30, 120
by_theme = {}; anyb = {}
random.seed(7)
reader = csv.reader(io.TextIOWrapper(zstandard.ZstdDecompressor().stream_reader(sys.stdin.buffer), encoding='utf-8'))
head = next(reader); n = 0
for row in reader:
    n += 1
    pid, fen, moves, rating, rd, pop, plays, themes = row[:8]
    r = int(rating)
    if r < 400 or r >= 1800 or int(rd) > 90 or int(pop) < 85 or int(plays) < 300: continue
    mv = moves.split()
    if len(mv) > 8: continue
    th = themes.split(); b = r // 100
    rec = [pid, fen, moves, r, [TI[t] for t in th if t in TI]]
    for t in th:
        if t in TI and t not in ('opening','middlegame','endgame','short','oneMove','sacrifice'):
            lst = by_theme.setdefault((t, b), [])
            if len(lst) < PER_THEME: lst.append(rec)
            elif random.random() < 0.02: lst[random.randrange(PER_THEME)] = rec
    lst = anyb.setdefault(b, [])
    if len(lst) < PER_BUCKET_ANY: lst.append(rec)
    elif random.random() < 0.005: lst[random.randrange(PER_BUCKET_ANY)] = rec
seen = {}
for lst in list(by_theme.values()) + list(anyb.values()):
    for rec in lst: seen[rec[0]] = rec
out = sorted(seen.values(), key=lambda x: x[3])
json.dump({'themes': THEMES, 'source': 'Lichess puzzle database (CC0), https://database.lichess.org', 'puzzles': out}, open(sys.argv[1], 'w'), separators=(',', ':'))
print('leídos', n, 'elegidos', len(out), file=sys.stderr)
from collections import Counter
c = Counter(t for (t, b), l in by_theme.items() for _ in l); print(dict(c), file=sys.stderr)
