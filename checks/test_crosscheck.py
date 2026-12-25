"""Independently grow connected subsets and solve their hitting constraints."""
import csv
import json
from functools import lru_cache
from itertools import combinations
from pathlib import Path
from ortools.sat.python import cp_model


@lru_cache(None)
def shapes(rows, cols, straight):
    cells = set(range(rows * cols))
    if straight:
        return [frozenset(y*cols+x for y in range(top, bottom+1) for x in range(left, right+1))
                for top in range(rows) for bottom in range(top, rows)
                for left in range(cols) for right in range(left, cols)]
    neighbors = {a: {b for b in cells if abs(a//cols-b//cols)+abs(a%cols-b%cols) == 1} for a in cells}
    found = {frozenset([i]) for i in cells}
    frontier = list(found)
    while frontier:
        p = frontier.pop()
        for i in set.union(*(neighbors[j] for j in p)) - p:
            q = p | {i}
            if q not in found:
                found.add(q)
                frontier.append(q)
    return list(found)


def optimum(n, pieces):
    model = cp_model.CpModel()
    stamps = [model.new_bool_var(str(i)) for i in range(n)]
    for piece in pieces:
        model.add_bool_or([stamps[i] for i in piece])
    model.minimize(sum(stamps))
    solver = cp_model.CpSolver()
    solver.parameters.num_workers = 1
    assert solver.solve(model) == cp_model.OPTIMAL
    return int(solver.objective_value)


def brute(n, pieces):
    for k in range(n+1):
        for candidate in combinations(range(n), k):
            if all(not p.isdisjoint(candidate) for p in pieces):
                return k


def verify(cases):
    """Check each case and return its CSV row."""
    rows = []
    for case in cases:
        r,c,k,s = (case[key] for key in ['rows','cols','min','straight'])
        pieces = [p for p in shapes(r,c,s) if len(p)>=k]
        masks = {sum(1<<i for i in p) for p in pieces}
        assert len(masks) == case['total']
        answer = case['stamps'].bit_count()
        assert all(case['stamps'] & p for p in masks)
        certified = 0
        for p in case['proof']:
            assert p in masks and not (certified & p)
            certified |= p
        assert len(case['proof']) in (0,answer)
        cp = optimum(r*c,pieces)
        assert cp == answer
        small = ''
        if r*c<=10:
            small = brute(r*c,pieces)
            assert small == answer
        rows.append([r,c,'straight' if s else 'connected',k,len(pieces),answer,cp,small,' '.join(map(str,case['proof'])),case['stamps']])
    return rows


def test_agreement():
    header = ['rows','cols','cut_mode','minimum_sale','pieces','typescript','cp_sat','brute_force','certificate_masks','stamp_mask']
    cases = json.loads(Path('.cache/cases.json').read_text())
    assert cases
    rows = verify(cases)
    assert len(rows) == len(cases)
    with Path('public/comparison.csv').open('w',newline='') as f:
        csv.writer(f,lineterminator='\n').writerows([header]+rows)
