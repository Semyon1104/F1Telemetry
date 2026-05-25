#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pypdf
import pandas as pd
from pathlib import Path
from collections import defaultdict
import sys
import argparse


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
    """Парсит PDF с чемпионатом гонщиков (оригинальная рабочая логика)"""

    print(f"   Parsing: {pdf_path.name}")

    # Извлекаем строки, сохраняя пустые
    all_lines = []
    with open(pdf_path, 'rb') as file:
        reader = pypdf.PdfReader(file)
        for page in reader.pages:
            text = page.extract_text()
            for line in text.split('\n'):
                all_lines.append(line)

    # Находим названия этапов
    rounds_names = []
    for i, line in enumerate(all_lines):
        if line == 'DRIVER':
            j = i + 2
            while j < len(all_lines):
                current = all_lines[j]
                if current.isdigit():
                    break
                if current and len(current) <= 4 and current not in ['FORMULA', 'logo', 'Page', 'The', 'F1']:
                    rounds_names.append(current)
                j += 1
            break

    num_rounds = len(rounds_names)
    print(f"   Found {num_rounds} rounds")

    # Парсим гонщиков
    drivers = []
    i = 0

    while i < len(all_lines):
        line = all_lines[i].strip()

        if not line or 'FORMULA' in line:
            i += 1
            continue

        if line.isdigit() and i + 2 < len(all_lines):
            next_line = all_lines[i + 1].strip()

            if next_line and ('.' in next_line or (next_line.replace(' ', '').isalpha() and len(next_line) > 2)):
                pos = line
                driver_name = next_line
                total = all_lines[i + 2].strip()

                if not total.isdigit():
                    i += 1
                    continue

                # Собираем данные (включая пустые строки)
                data = []
                j = i + 3

                while j < len(all_lines):
                    current = all_lines[j]
                    current_stripped = current.strip()

                    # Проверяем следующий гонщик
                    if current_stripped.isdigit() and j + 1 < len(all_lines):
                        next_candidate = all_lines[j + 1].strip()
                        if next_candidate and ('.' in next_candidate or (
                                next_candidate.replace(' ', '').isalpha() and len(next_candidate) > 2)):
                            break

                    # Пропускаем мусор
                    if len(current) > 20 or 'FORMULA' in current or 'logo' in current or 'copyright' in current:
                        j += 1
                        continue

                    data.append(current_stripped if current_stripped else '')
                    j += 1

                # Ожидаемое количество записей = num_rounds * 2 (очки + позиция)
                expected = num_rounds * 2
                current_count = len(data)

                # Вычисляем сколько пробелов не хватает
                missing = expected - current_count

                if missing > 0:
                    print(f"      {driver_name}: missing {missing} empty cells")

                    # ЛОГИКА 1: Находим места где идут подряд пустые строки
                    new_data = []
                    for idx, val in enumerate(data):
                        new_data.append(val)
                        # Если находим два пробела подряд и еще нужны пробелы
                        if idx + 1 < len(data) and data[idx] == '' and data[idx + 1] == '' and missing > 0:
                            new_data.insert(idx + 1, '')
                            missing -= 1
                            print(f"         Added empty at double empty position {idx + 1}")

                    data = new_data

                # Определяем тип сессии по имени папки
                is_sprint = 'sprint' in str(pdf_path).lower()

                # ЛОГИКА 2: Исправляем сдвинутые данные (призовые позиции)
                if missing > 0:
                    # Определяем призовые позиции
                    if is_sprint:
                        prize_positions = [str(i) for i in range(1, 9)]
                    else:
                        prize_positions = [str(i) for i in range(1, 11)]

                    max_iterations = 10
                    iteration = 0

                    while missing > 0 and iteration < max_iterations:
                        iteration += 1
                        inserted = False

                        for idx in range(len(data) - 1):
                            if data[idx] == '' and data[idx + 1] in prize_positions:
                                data.insert(idx + 1, '')
                                missing -= 1
                                inserted = True
                                print(f"         Added empty before prize position at index {idx + 1}")
                                break

                        if not inserted:
                            while missing > 0:
                                data.append('')
                                missing -= 1
                                print(f"         Added to end")
                            break

                # Разделяем на очки и позиции
                points = []
                positions = []

                for idx, val in enumerate(data):
                    if idx % 2 == 0:
                        points.append(val)
                    else:
                        positions.append(val)

                # Заполняем все этапы
                final_points = [''] * num_rounds
                final_positions = [''] * num_rounds

                for idx in range(min(len(points), num_rounds)):
                    final_points[idx] = points[idx]
                for idx in range(min(len(positions), num_rounds)):
                    final_positions[idx] = positions[idx]

                drivers.append({
                    'Pos': pos,
                    'Driver': driver_name,
                    'Total': total,
                    'Points': final_points,
                    'Positions': final_positions
                })

                i = j
                continue

        i += 1

    return drivers, rounds_names


def process_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает файлы чемпионата гонщиков с фильтрацией (только race/sprint)"""
    # Парсер работает только для race и sprint
    if session_filter not in [None, 'race', 'sprint']:
        print(f"   SKIP: Drivers championship not applicable for session {session_filter}")
        return 0, 0

    folders = ['race', 'sprint']
    processed = 0
    errors = 0

    for year_dir in data_dir.iterdir():
        if not year_dir.is_dir() or not year_dir.name.isdigit():
            continue
        if year_filter and year_dir.name != year_filter:
            continue

        for gp_dir in year_dir.iterdir():
            if not gp_dir.is_dir():
                continue
            if race_filter and gp_dir.name != race_filter:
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
                                row[f'{round_name}_Points'] = driver['Points'][idx]
                                row[f'{round_name}_Pos'] = driver['Positions'][idx]
                            rows.append(row)

                        df = pd.DataFrame(rows)
                        df.to_csv(csv_file, index=False, encoding='utf-8-sig', sep=';')
                        print(f"   OK: Saved {csv_file.name} ({len(drivers)} drivers)")
                        processed += 1
                    else:
                        print(f"   ERROR: Failed to parse")
                        errors += 1
                except Exception as e:
                    print(f"   ERROR: {e}")
                    errors += 1

    return processed, errors


def main():
    parser = argparse.ArgumentParser(description='Парсинг чемпионата гонщиков F1')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session', help='Тип сессии (race/sprint/qualifying/sprint_qualifying)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"ERROR: Data folder not found: {data_dir}")
        sys.exit(1)

    print(f"Data folder: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        processed, errors = process_files(data_dir)
    else:
        processed, errors = process_files(data_dir,
                                        year_filter=args.year,
                                        race_filter=args.race,
                                        session_filter=args.session)

    print(f"\n{'=' * 60}")
    print(f"Processed: {processed}, Errors: {errors}")
    print(f"{'=' * 60}")


if __name__ == "__main__":
    main()