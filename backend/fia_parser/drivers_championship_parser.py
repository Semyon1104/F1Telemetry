#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
from collections import defaultdict


def make_unique_round_names(rounds_names):
    """Добавляет суффиксы к повторяющимся названиям этапов"""
    counts = defaultdict(int)
    unique_names = []

    for name in rounds_names:
        counts[name] += 1
        if counts[name] > 1:
            unique_names.append(f"{name}_{counts[name]}")
        else:
            unique_names.append(name)

    return unique_names


def parse_drivers_championship(pdf_path: Path):
    """Парсит PDF с чемпионатом гонщиков используя координаты"""

    print(f"   Parsing: {pdf_path.name}")

    all_chars = []
    rounds_names = []

    with pdfplumber.open(pdf_path) as pdf:
        # Собираем все символы с координатами со всех страниц
        for page_num, page in enumerate(pdf.pages):
            chars = page.chars
            for char in chars:
                all_chars.append({
                    'text': char['text'],
                    'x0': char['x0'],
                    'y0': char['y0'],
                    'page': page_num
                })

    # Группируем символы по Y координате (строкам) с точностью до 3 пикселей
    lines = {}
    for char in all_chars:
        y = round(char['y0'], 1)
        if y not in lines:
            lines[y] = []
        lines[y].append(char)

    # Сортируем строки по Y
    sorted_y = sorted(lines.keys())

    # Преобразуем каждую строку в текст
    text_lines = []
    for y in sorted_y:
        line_chars = sorted(lines[y], key=lambda c: c['x0'])
        line_text = ''.join([c['text'] for c in line_chars])
        text_lines.append(line_text)

    # Теперь ищем структуру
    drivers = []
    i = 0

    # Находим заголовки этапов
    for i, line in enumerate(text_lines):
        if 'DRIVER' in line and 'TOTAL' in line:
            parts = line.split()
            for idx, p in enumerate(parts):
                if p == 'TOTAL':
                    rounds_names = parts[idx + 1:]
                    break
            break

    print(f"   Found {len(rounds_names)} rounds")

    # Парсим строки с гонщиками
    i = 0
    while i < len(text_lines):
        line = text_lines[i].strip()

        # Ищем строку с позицией (число)
        if line.isdigit() and i + 2 < len(text_lines):
            next_line = text_lines[i + 1].strip()
            # Проверяем, что следующая строка - имя гонщика
            if '.' in next_line or (next_line.isalpha() and len(next_line) > 2):
                pos = line
                driver_name = next_line
                total = text_lines[i + 2].strip()

                if total.isdigit():
                    # Следующие строки - данные по этапам
                    # Идем до следующего гонщика или конца
                    data = []
                    j = i + 3
                    found_next = False

                    while j < len(text_lines):
                        current = text_lines[j].strip()
                        # Проверяем, не начало ли это следующего гонщика
                        if current.isdigit() and j + 1 < len(text_lines):
                            next_candidate = text_lines[j + 1].strip()
                            if '.' in next_candidate or (next_candidate.isalpha() and len(next_candidate) > 2):
                                found_next = True
                                break

                        # Добавляем значение (пустые строки тоже важны)
                        data.append(current if current else '')
                        j += 1

                    # Разделяем на очки и позиции (чередуются)
                    points = []
                    positions = []

                    for idx, val in enumerate(data):
                        if idx % 2 == 0:
                            points.append(val)
                        else:
                            positions.append(val)

                    # Заполняем все этапы
                    final_points = [''] * len(rounds_names)
                    final_positions = [''] * len(rounds_names)

                    for idx in range(min(len(points), len(rounds_names))):
                        final_points[idx] = points[idx]
                    for idx in range(min(len(positions), len(rounds_names))):
                        final_positions[idx] = positions[idx]

                    drivers.append({
                        'Pos': pos,
                        'Driver': driver_name,
                        'Total': total,
                        'Points': final_points,
                        'Positions': final_positions
                    })

                    if found_next:
                        i = j
                    else:
                        i = j
                    continue

        i += 1

    return drivers, rounds_names


def process_all_files(data_dir: Path):
    """Обрабатывает все файлы"""
    folders = ['race', 'sprint']

    processed = 0
    errors = 0

    for year_dir in data_dir.iterdir():
        if not year_dir.is_dir() or not year_dir.name.isdigit():
            continue

        for gp_dir in year_dir.iterdir():
            if not gp_dir.is_dir():
                continue

            for folder in folders:
                folder_path = gp_dir / folder
                if not folder_path.exists():
                    continue

                pdf_files = list(folder_path.glob("*driverschampionship*.pdf"))
                if not pdf_files:
                    pdf_files = list(folder_path.glob("*driverchampionship*.pdf"))
                if not pdf_files:
                    continue

                csv_file = folder_path / "drivers_championship.csv"

                print(f"\n[FOLDER] {year_dir.name}/{gp_dir.name}/{folder}")
                pdf_path = pdf_files[0]

                try:
                    drivers, rounds_names = parse_drivers_championship(pdf_path)

                    if drivers and rounds_names:
                        unique_round_names = make_unique_round_names(rounds_names)

                        rows = []
                        for driver in drivers:
                            row = {
                                'Pos': driver['Pos'],
                                'Driver': driver['Driver'],
                                'Total': driver['Total']
                            }
                            for idx, round_name in enumerate(unique_round_names):
                                row[f'{round_name}_Points'] = driver['Points'][idx] if idx < len(
                                    driver['Points']) else ''
                                row[f'{round_name}_Pos'] = driver['Positions'][idx] if idx < len(
                                    driver['Positions']) else ''
                            rows.append(row)

                        df = pd.DataFrame(rows)
                        df.to_csv(csv_file, index=False, encoding='utf-8-sig')
                        print(f"   OK: Saved {csv_file.name} ({len(drivers)} drivers)")
                        processed += 1
                    else:
                        print(f"   ERROR: Failed to parse")
                        errors += 1
                except Exception as e:
                    print(f"   ERROR: {e}")
                    errors += 1

    print(f"\n{'=' * 60}")
    print(f"Processed: {processed}, Errors: {errors}")
    print(f"{'=' * 60}")


if __name__ == "__main__":
    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"ERROR: Data folder not found: {data_dir}")
    else:
        process_all_files(data_dir)