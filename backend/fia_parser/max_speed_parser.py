#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import re
import argparse


def parse_max_speeds(pdf_path: Path):
    """Парсит PDF с максимальными скоростями с отладочным выводом"""

    print(f"   Parsing: {pdf_path.name}")

    speed_data = {
        'Speed1': [],  # Интервал 1
        'Speed2': [],  # Интервал 2
        'Speed3': [],  # Интервал 3
        'Speed4': []  # Интервал 4
    }

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                print(f"\n   {'=' * 60}")
                print(f"   Page {page_num}")
                print(f"   {'=' * 60}")

                tables = page.extract_tables()

                print(f"\n   [DEBUG] Found {len(tables)} tables on page {page_num}")

                # Проходим по всем таблицам для отладки
                for idx, table in enumerate(tables):
                    if table and len(table) > 0:
                        print(
                            f"\n   [DEBUG] Table {idx}: {len(table)} rows, {len(table[0]) if table[0] else 0} columns")
                        print(f"   [DEBUG] First row: {table[0] if table else 'None'}")
                        if len(table) > 1:
                            print(f"   [DEBUG] Second row: {table[1]}")
                        if len(table) > 2:
                            print(f"   [DEBUG] Third row: {table[2]}")
                        if len(table) > 3:
                            print(f"   [DEBUG] Fourth row: {table[3]}")

                # Ожидаем 4 таблицы на странице
                if len(tables) >= 4:
                    print(f"\n   [DEBUG] Processing 4 tables...")

                    # Таблица 1 - Speed 1 (4 колонки: Pos, No, Driver, Speed)
                    if tables[0] and len(tables[0]) > 0:
                        print(f"\n   [DEBUG] Table 0 (Speed 1): {len(tables[0])} rows")

                        # Пропускаем заголовок если есть
                        start_row = 0
                        if tables[0][0] and any('Pos' in str(cell).upper() if cell else False for cell in tables[0][0]):
                            print(f"   [DEBUG] Skipping header row in table 0")
                            start_row = 1

                        for row in tables[0][start_row:]:
                            print(f"   [DEBUG] Table 0 row: {row}")

                            if row and len(row) >= 4:
                                # Проверяем что это строка с данными (первая колонка - число)
                                first_cell = str(row[0]).strip() if row[0] else ''
                                if first_cell and first_cell.isdigit():
                                    speed_data['Speed1'].append({
                                        'Pos': first_cell,
                                        'No': str(row[1]).strip() if row[1] else '',
                                        'Driver': str(row[2]).strip() if row[2] else '',
                                        'Speed': str(row[3]).strip() if row[3] else ''
                                    })
                                    print(
                                        f"   [DEBUG] Added to Speed1: Pos={first_cell}, No={row[1]}, Driver={row[2]}, Speed={row[3]}")

                    # Таблица 2 - Speed 2 (3 колонки: No, Driver, Speed)
                    if tables[1] and len(tables[1]) > 0:
                        print(f"\n   [DEBUG] Table 1 (Speed 2): {len(tables[1])} rows")

                        # Пропускаем заголовок если есть
                        start_row = 0
                        if tables[1][0] and any('No' in str(cell).upper() if cell else False for cell in tables[1][0]):
                            print(f"   [DEBUG] Skipping header row in table 1")
                            start_row = 1

                        for row in tables[1][start_row:]:
                            print(f"   [DEBUG] Table 1 row: {row}")

                            if row and len(row) >= 3:
                                first_cell = str(row[0]).strip() if row[0] else ''
                                if first_cell and (first_cell.isdigit() or first_cell.replace('.', '').isdigit()):
                                    speed_data['Speed2'].append({
                                        'Pos': '',
                                        'No': str(row[0]).strip(),
                                        'Driver': str(row[1]).strip() if row[1] else '',
                                        'Speed': str(row[2]).strip() if row[2] else ''
                                    })
                                    print(f"   [DEBUG] Added to Speed2: No={row[0]}, Driver={row[1]}, Speed={row[2]}")

                        # Добавляем позиции в Speed 2
                        for idx, item in enumerate(speed_data['Speed2'], 1):
                            item['Pos'] = str(idx)
                            print(f"   [DEBUG] Speed2: Set Pos={idx} for {item['Driver']}")

                    # Таблица 3 - Speed 3 (3 колонки: No, Driver, Speed)
                    if tables[2] and len(tables[2]) > 0:
                        print(f"\n   [DEBUG] Table 2 (Speed 3): {len(tables[2])} rows")

                        start_row = 0
                        if tables[2][0] and any('No' in str(cell).upper() if cell else False for cell in tables[2][0]):
                            print(f"   [DEBUG] Skipping header row in table 2")
                            start_row = 1

                        for row in tables[2][start_row:]:
                            print(f"   [DEBUG] Table 2 row: {row}")

                            if row and len(row) >= 3:
                                first_cell = str(row[0]).strip() if row[0] else ''
                                if first_cell and (first_cell.isdigit() or first_cell.replace('.', '').isdigit()):
                                    speed_data['Speed3'].append({
                                        'Pos': '',
                                        'No': str(row[0]).strip(),
                                        'Driver': str(row[1]).strip() if row[1] else '',
                                        'Speed': str(row[2]).strip() if row[2] else ''
                                    })
                                    print(f"   [DEBUG] Added to Speed3: No={row[0]}, Driver={row[1]}, Speed={row[2]}")

                        # Добавляем позиции в Speed 3
                        for idx, item in enumerate(speed_data['Speed3'], 1):
                            item['Pos'] = str(idx)
                            print(f"   [DEBUG] Speed3: Set Pos={idx} for {item['Driver']}")

                    # Таблица 4 - Speed 4 (3 колонки: No, Driver, Speed)
                    if tables[3] and len(tables[3]) > 0:
                        print(f"\n   [DEBUG] Table 3 (Speed 4): {len(tables[3])} rows")

                        start_row = 0
                        if tables[3][0] and any('No' in str(cell).upper() if cell else False for cell in tables[3][0]):
                            print(f"   [DEBUG] Skipping header row in table 3")
                            start_row = 1

                        for row in tables[3][start_row:]:
                            print(f"   [DEBUG] Table 3 row: {row}")

                            if row and len(row) >= 3:
                                first_cell = str(row[0]).strip() if row[0] else ''
                                if first_cell and (first_cell.isdigit() or first_cell.replace('.', '').isdigit()):
                                    speed_data['Speed4'].append({
                                        'Pos': '',
                                        'No': str(row[0]).strip(),
                                        'Driver': str(row[1]).strip() if row[1] else '',
                                        'Speed': str(row[2]).strip() if row[2] else ''
                                    })
                                    print(f"   [DEBUG] Added to Speed4: No={row[0]}, Driver={row[1]}, Speed={row[2]}")

                        # Добавляем позиции в Speed 4
                        for idx, item in enumerate(speed_data['Speed4'], 1):
                            item['Pos'] = str(idx)
                            print(f"   [DEBUG] Speed4: Set Pos={idx} for {item['Driver']}")

                else:
                    print(f"\n   [DEBUG] Less than 4 tables found: {len(tables)}")

    except Exception as e:
        print(f"   ERROR parsing {pdf_path}: {e}")
        return None

    # Проверяем, есть ли данные
    if not any(speed_data.values()):
        print(f"   WARNING: No data extracted")
        print(f"   [DEBUG] Speed data: {speed_data}")
        return None

    print(f"\n   [DEBUG] Final data summary:")
    for key, value in speed_data.items():
        print(f"   [DEBUG] {key}: {len(value)} records")
        if value and len(value) > 0:
            print(f"   [DEBUG]   First record: {value[0]}")
            if len(value) > 1:
                print(f"   [DEBUG]   Last record: {value[-1]}")

    return speed_data


def save_single_csv(speed_data: dict, output_path: Path, interval_names: dict = None):
    """Сохраняет все интервалы в один CSV с колонкой Interval"""

    if not speed_data:
        return False

    # Сопоставление ключей с названиями интервалов
    if interval_names is None:
        interval_names = {
            'Speed1': 'SPEED TRAP ',
            'Speed2': 'FINISH LINE ',
            'Speed3': 'INTERMEDIATE 1',
            'Speed4': 'INTERMEDIATE 2'
        }

    combined_data = []
    for interval_key, data in speed_data.items():
        # Используем красивое название вместо номера
        interval_name = interval_names.get(interval_key, interval_key.replace('Speed', 'Interval '))
        for item in data:
            combined_data.append({
                'Interval': interval_name,
                'Pos': item['Pos'],
                'No': item['No'],
                'Driver': item['Driver'],
                'Speed': item['Speed']
            })

    df = pd.DataFrame(combined_data)
    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   OK: Saved {output_path.name} ({len(df)} records)")
    return True


def process_all_max_speed_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает все файлы maxspeeds с фильтрацией"""

    # Определяем папки для поиска в зависимости от session_filter
    if session_filter == 'race':
        folders_to_check = ['race']
    elif session_filter == 'sprint':
        folders_to_check = ['sprint']
    elif session_filter == 'qualifying':
        folders_to_check = ['qualifying']
    elif session_filter == 'sprint_qualifying':
        folders_to_check = ['sprint qualifying']
    elif session_filter == 'practice_1':
        folders_to_check = ['practice_1']
    elif session_filter == 'practice_2':
        folders_to_check = ['practice_2']
    elif session_filter == 'practice_3':
        folders_to_check = ['practice_3']
    else:
        folders_to_check = ['race', 'sprint', 'qualifying', 'sprint qualifying', 'practice_1', 'practice_2',
                            'practice_3']

    processed = 0
    skipped = 0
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

            for folder in folders_to_check:
                folder_path = gp_dir / folder
                if not folder_path.exists():
                    continue

                # Ищем PDF с maxspeeds или max_speeds в имени
                pdf_files = list(folder_path.glob("*maximumspeeds*.pdf"))
                if not pdf_files:
                    pdf_files = list(folder_path.glob("*max_speeds*.pdf"))
                if not pdf_files:
                    continue

                csv_file = folder_path / "max_speeds.csv"

                # Исправлено: сначала определяем pdf_path, потом используем
                pdf_path = pdf_files[0]

                print(f"\n{'=' * 60}")
                print(f"[FOLDER] {year_dir.name}/{gp_dir.name}/{folder}")
                print(f"{'=' * 60}")
                print(f"[DEBUG] PDF path: {pdf_path}")
                print(f"[DEBUG] CSV path: {csv_file}")

                speed_data = parse_max_speeds(pdf_path)

                if speed_data and any(speed_data.values()):
                    if save_single_csv(speed_data, csv_file):
                        processed += 1
                    else:
                        errors += 1
                else:
                    print(f"   ERROR: Failed to parse PDF")
                    errors += 1

    print(f"\n{'=' * 60}")
    print(f"Processed: {processed}, Skipped: {skipped}, Errors: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг максимальных скоростей F1 с отладкой')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session',
                        help='Тип сессии (race/sprint/qualifying/sprint_qualifying/practice_1/practice_2/practice_3)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"ERROR: Data folder not found: {data_dir}")
        sys.exit(1)

    print(f"Data folder: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        process_all_max_speed_files(data_dir)
    else:
        process_all_max_speed_files(data_dir,
                                    year_filter=args.year,
                                    race_filter=args.race,
                                    session_filter=args.session)


if __name__ == "__main__":
    main()