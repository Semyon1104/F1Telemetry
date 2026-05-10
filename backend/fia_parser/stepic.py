from itertools import combinations

def solve_for_size(n, horiz_per_row):
    # n - размер доски (четный)
    # horiz_per_row - сколько горизонтальных доминошек в строке (для n=4 это 1, для n=8 это 2)
    # тогда в столбце должно быть horiz_per_row вертикальных доминошек (по симметрии?)

    # На самом деле: в каждой строке horiz_per_row горизонтальных доминошек → 2*horiz_per_row клеток строки горизонтальны.
    # Остальные n - 2*horiz_per_row клеток в строке вертикальны.
    # В столбце количество горизонтальных клеток должно быть таким же, как и вертикальных? Нет, условие: в каждом столбце ровно horiz_per_row вертикальных доминошек → 2*horiz_per_row клеток столбца вертикальны.
    # Остальные n - 2*horiz_per_row клеток столбца горизонтальны.
    # Значит, в столбце должно быть n - 2*horiz_per_row горизонтальных клеток.

    # Для n=8, horiz_per_row=2: в столбце 8-4=4 горизонтальных клетки.
    # Для n=4, horiz_per_row=1: в столбце 4-2=2 горизонтальных клетки.

    vert_per_col = horiz_per_row  # вертикальных доминошек в столбце

    def gen_horiz(row, choices):
        if row == n:
            h_cells = [[False]*n for _ in range(n)]
            for i in range(n):
                for (j1, j2) in choices[i]:
                    h_cells[i][j1] = True
                    h_cells[i][j2] = True

            # Проверка: в каждом столбце ровно n - 2*horiz_per_row горизонтальных клеток
            for j in range(n):
                if sum(h_cells[i][j] for i in range(n)) != n - 2*horiz_per_row:
                    return

            # Оставшиеся клетки — вертикальные
            v_cells = [[not h_cells[i][j] for j in range(n)] for i in range(n)]

            # Проверка: в каждом столбце ровно vert_per_col вертикальных доминошек (т.е. 2*vert_per_col вертикальных клеток)
            for j in range(n):
                vert_positions = [i for i in range(n) if v_cells[i][j]]
                if len(vert_positions) != 2*vert_per_col:
                    return
                # Они должны разбиваться на пары (i, i+1)
                vert_positions.sort()
                ok = True
                for k in range(0, len(vert_positions), 2):
                    if vert_positions[k] + 1 != vert_positions[k+1]:
                        ok = False
                        break
                if not ok:
                    return
            nonlocal count
            count += 1
            return

        # Генерируем все способы разместить horiz_per_row непересекающихся горизонтальных доминошек в строке
        starts = list(range(n-1))
        # Выбираем horiz_per_row различных начал
        for start_indices in combinations(starts, horiz_per_row):
            # Проверяем, что доминошки не пересекаются
            # То есть для любых a,b из start_indices: |a-b| > 1
            ok = True
            for idx1 in range(horiz_per_row):
                for idx2 in range(idx1+1, horiz_per_row):
                    if abs(start_indices[idx1] - start_indices[idx2]) <= 1:
                        ok = False
                        break
                if not ok:
                    break
            if not ok:
                continue
            # Упорядочим
            starts_sorted = sorted(start_indices)
            dominoes = [(s, s+1) for s in starts_sorted]
            gen_horiz(row+1, choices + [dominoes])

    count = 0
    gen_horiz(0, [])
    return count

# Для n=4, horiz_per_row=1
print("n=4:", solve_for_size(4, 1))  # должно быть 9

# Для n=8, horiz_per_row=2 — запускать нереально (очень долго)
# print("n=8:", solve_for_size(8, 2))  # аналитически 11025