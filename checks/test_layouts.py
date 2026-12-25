"""Check split labels with a separate CP-SAT model, and the shift sweep with random shifts."""
import csv
import json
import math
import random
from pathlib import Path

import pytest
from ortools.sat.python import cp_model
from test_crosscheck import shapes

TEXT = ['MELORA', '250 mg', 'B F204', 'EXP 08/28']


def sizes(cap):
    em = cap / .562
    return [len(t) * em * .6 for t in TEXT], em * 1.06


def pieces_of(case):
    return [p for p in shapes(case['rows'], case['cols'], case['straight']) if len(p) >= case['min']]


def fewest_copies(places, pieces):
    """Fewest copies of one detail when it has the strip to itself, or None."""
    model = cp_model.CpModel()
    use = {cells: model.new_bool_var(str(sorted(cells))) for cells in places}
    for piece in pieces:
        model.add(sum(v for cells, v in use.items() if cells <= piece) >= 1)
    model.minimize(sum(use.values()))
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    return int(solver.objective_value) if solver.solve(model) == cp_model.OPTIMAL else None


def least_print(case):
    """Smallest number of printed characters, or None if no layout works."""
    rows, cols, w, h = (case[k] for k in ['rows', 'cols', 'w', 'h'])
    widths, line = sizes(case['cap'])
    model = cp_model.CpModel()
    use = {}
    for f, width in enumerate(widths):
        for row in range(rows):
            for left in range(cols):
                runs = [x for x in range(left, cols) if width <= (x - left + 1) * w - 2 + 1e-9]
                # The app only tries the shortest run that is wide enough. Small grids check here that longer runs never help.
                for right in runs if rows * cols <= 6 else runs[:1]:
                    cells = frozenset(row * cols + x for x in range(left, right + 1))
                    if not any(case['blocked'] >> i & 1 for i in cells):
                        use[f, cells] = model.new_bool_var(f'{f}{sorted(cells)}')
    pieces = pieces_of(case)
    for f in range(4):
        # Sharing pockets can never reduce the copies a detail needs. Saying so up front saves the solver minutes.
        copies = fewest_copies([cells for g, cells in use if g == f], pieces)
        if copies is None:
            return None
        model.add(sum(v for (g, _), v in use.items() if g == f) >= copies)
    for piece in pieces:
        for f in range(4):
            model.add(sum(v for (g, cells), v in use.items() if g == f and cells <= piece) >= 1)
    for i in range(rows * cols):
        model.add(sum(v for (_, cells), v in use.items() if i in cells) <= math.floor((h - 2) / line + 1e-9))
    model.minimize(sum(len(TEXT[f]) * v for (f, _), v in use.items()))
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    status = solver.solve(model)
    assert status in (cp_model.OPTIMAL, cp_model.INFEASIBLE)
    return int(solver.objective_value) if status == cp_model.OPTIMAL else None


def test_split_labels_agree():
    cases = json.loads(Path('.cache/split.json').read_text())
    assert len(cases) > 100
    rows = []
    for case in cases:
        answer = case['chars'] if case['status'] == 'optimal' else case['status']
        found = least_print(case)
        found = 'impossible' if found is None else found
        assert answer == found, case
        rows.append([case['rows'], case['cols'], 'straight' if case['straight'] else 'connected', case['min'], case['w'],
                     case['h'], case['cap'], case['blocked'], answer, found])
    assert {'impossible'} < {r[-1] for r in rows}
    header = ['rows', 'cols', 'cut_mode', 'minimum_sale', 'pocket_w', 'pocket_h', 'letter_height', 'blocked_mask', 'typescript', 'cp_sat']
    with Path('public/split-comparison.csv').open('w', newline='') as f:
        csv.writer(f, lineterminator='\n').writerows([header] + rows)


def lost_at(case, pieces, dx, dy, seen):
    """Pieces that lose a detail when the repeat starts at dx, dy. Text rectangles are placed one by one."""
    widths, line = sizes(case['cap'])
    block, px, py = max(widths), max(widths) + case['gap'], 4 * line + case['gap']
    cols, rows, w, h = (case[k] for k in ['cols', 'rows', 'w', 'h'])
    copies = [set() for _ in TEXT]
    for f, width in enumerate(widths):
        for a in range(-1, int(cols * w / px) + 2):
            for b in range(-1, int(rows * h / py) + 2):
                x, y = dx + a * px + (block - width) / 2, dy + b * py + f * line
                if x < 0 or y < 0 or x + width > cols * w or y + line > rows * h:
                    continue
                copies[f].add(sum(1 << (r * cols + c) for r in range(int(y // h), int((y + line) // h) + 1)
                                  for c in range(int(x // w), int((x + width) // w) + 1)))
    # Many shifts give the same copies, so remember the count for each set of copies.
    key = tuple(map(frozenset, copies))
    if key not in seen:
        seen[key] = sum(any(not any(m & p == m for m in marks) for marks in copies) for p in pieces)
    return seen[key]


@pytest.mark.parametrize('case', json.loads(Path('.cache/shifts.json').read_text()),
                         ids=lambda c: f"{c['rows']}x{c['cols']}-h{c['h']}-min{c['min']}-gap{c['gap']}")
def test_random_shifts_stay_inside_the_sweep(case):
    pieces = [sum(1 << i for i in p) for p in pieces_of(case)]
    seen = {}
    widths, line = sizes(case['cap'])
    rng = random.Random(7)
    n = 1500
    found = [lost_at(case, pieces, rng.random() * (max(widths) + case['gap']), rng.random() * (4 * line + case['gap']), seen) for _ in range(n)]
    assert case['best'] <= min(found) and max(found) <= case['worst']
    assert lost_at(case, pieces, case['dx'], case['dy'], seen) == case['worst']
    mean = sum(found) / n
    spread = (sum((x - mean) ** 2 for x in found) / n) ** .5
    assert abs(mean - case['mean']) <= 5 * spread / n ** .5 + 1e-9
