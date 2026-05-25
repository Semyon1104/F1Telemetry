#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import re
import argparse


def parse_lapchart(pdf_path: Path):
    """Парсит PDF с lapchart, объединяя данные с нескольких страниц"""

    print(f"   Parsing: {pdf_path.name}")

    all_data = {}  # lap_num -> {position: car_number}
    all_positions = set()  # все номера позиций, которые встречаются
    grid_data = {}  # данные GRID (позиции на старте)
    max_columns = 0

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                print(f"   Page {page_num}...")

                text = page.extract_text()
                if not text:
                    continue

                lines = [line.strip() for line in text.split('\n') if line.strip()]

                # Ищем шапку таблицы на странице
                page_positions = []
                found_headers = False

                for line in lines:
                    if re.match(r'^POS\s+\d+', line, re.IGNORECASE) or line.startswith('POS'):
                        parts = line.split()
                        if parts[0].upper() == 'POS' or parts[0].upper() == 'POSITION':
                            page_positions = parts[1:]
                        else:
                            page_positions = parts[1:] if len(parts) > 1 else []
                        found_headers = True
                        print(f"      Found positions on page {page_num}: {page_positions[:5]}...")
                        break

                # Парсим строки с данными
                for line in lines:
                    upper_line = line.upper()
                    if upper_line.startswith('LAP') or (upper_line.startswith('GRID')):
                        parts = line.split()
                        if len(parts) >= 2:
                            # Определяем тип строки
                            if upper_line.startswith('GRID'):
                                lap_key = 'GRID'
                                positions = parts[1:]
                            else:
                                lap_key = int(parts[1])
                                positions = parts[2:] if len(parts) > 2 else []

                            # Инициализируем запись
                            if lap_key not in all_data:
                                all_data[lap_key] = {}

                            # Добавляем позиции
                            if page_positions:
                                for idx, pos in enumerate(positions):
                                    if idx < len(page_positions):
                                        position_key = page_positions[idx]
                                        all_positions.add(position_key)
                                        if pos and pos != '':
                                            all_data[lap_key][position_key] = pos
                            else:
                                # Если нет заголовка, используем порядковый номер
                                for idx, pos in enumerate(positions):
                                    position_key = str(idx + 1)
                                    all_positions.add(position_key)
                                    if pos and pos != '':
                                        all_data[lap_key][position_key] = pos

    except Exception as e:
        print(f"   ERROR parsing {pdf_path}: {e}")
        return None, None

    if not all_data:
        print(f"   WARNING: No data extracted")
        return None, None

    # Сортируем позиции по номеру
    sorted_positions = sorted(all_positions, key=lambda x: int(x) if x.isdigit() else 999)

    # Создаем DataFrame
    rows = []
    # Сначала обрабатываем GRID
    if 'GRID' in all_data:
        row = {'Lap': 'GRID'}
        lap_data = all_data['GRID']
        for pos in sorted_positions:
            row[pos] = lap_data.get(pos, '')
        rows.append(row)

    # Затем обрабатываем обычные круги
    for lap in sorted([l for l in all_data.keys() if l != 'GRID']):
        row = {'Lap': lap}
        lap_data = all_data[lap]
        for pos in sorted_positions:
            row[pos] = lap_data.get(pos, '')
        rows.append(row)

    df = pd.DataFrame(rows)

    # Упорядочиваем колонки
    columns = ['Lap'] + sorted_positions
    df = df[columns]

    print(f"   Extracted {len(df)} rows (including GRID), {len(sorted_positions)} positions")
    print(f"   Lap range: GRID - {max([l for l in all_data.keys() if l != 'GRID'])}")

    return df, columns


def parse_lapchart_v2(pdf_path: Path):
    """Версия 2: парсинг через таблицы с объединением по страницам"""

    print(f"   Parsing with tables: {pdf_path.name}")

    all_data = {}  # lap_num -> {position: car_number}
    all_positions = set()

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                print(f"   Page {page_num}...")

                # Извлекаем таблицы
                tables = page.extract_tables()

                if not tables:
                    continue

                for table in tables:
                    if not table or len(table) < 2:
                        continue

                    # Ищем строку с заголовком (POS)
                    header_row = None
                    header_idx = -1
                    page_positions = []

                    for idx, row in enumerate(table):
                        if row and row[0] and ('POS' in str(row[0]).upper() or 'POSITION' in str(row[0]).upper()):
                            header_row = row
                            header_idx = idx
                            # Извлекаем номера позиций
                            for cell in row[1:]:
                                if cell and str(cell).strip():
                                    page_positions.append(str(cell).strip())
                            break

                    # Сохраняем все позиции со страницы
                    if page_positions:
                        for pos in page_positions:
                            all_positions.add(pos)

                    # Обрабатываем строки с данными
                    start_idx = header_idx + 1 if header_idx >= 0 else 0
                    for row in table[start_idx:]:
                        if not row or len(row) < 2:
                            continue

                        first_cell = str(row[0]).strip().upper() if row[0] else ''

                        # Проверяем, содержит ли строка LAP или GRID
                        if 'LAP' in first_cell or 'GRID' in first_cell or first_cell.isdigit():
                            # Извлекаем номер круга или GRID
                            if 'GRID' in first_cell:
                                lap_key = 'GRID'
                                positions = row[1:]
                            elif 'LAP' in first_cell:
                                lap_num = re.sub(r'LAP\s*', '', first_cell, flags=re.IGNORECASE)
                                lap_key = int(lap_num) if lap_num.isdigit() else lap_num
                                positions = row[1:]
                            else:
                                # Это может быть продолжение данных с предыдущей страницы
                                # или просто номер круга
                                lap_key = int(first_cell) if first_cell.isdigit() else first_cell
                                positions = row[1:] if len(row) > 1 else []

                            if lap_key not in all_data:
                                all_data[lap_key] = {}

                            # Добавляем позиции
                            if page_positions:
                                for idx, cell in enumerate(positions):
                                    if idx < len(page_positions):
                                        position_key = page_positions[idx]
                                        value = str(cell).strip() if cell else ''
                                        if value and value != '':
                                            all_data[lap_key][position_key] = value
                            else:
                                # Используем порядковый номер как ключ позиции
                                for idx, cell in enumerate(positions):
                                    position_key = str(idx + 1)
                                    all_positions.add(position_key)
                                    value = str(cell).strip() if cell else ''
                                    if value and value != '':
                                        all_data[lap_key][position_key] = value

    except Exception as e:
        print(f"   ERROR parsing with tables: {e}")
        return None, None

    if not all_data:
        return None, None

    # Сортируем позиции по номеру
    sorted_positions = sorted(all_positions, key=lambda x: int(x) if x.isdigit() else 999)

    # Создаем DataFrame
    rows = []
    # Сначала GRID
    if 'GRID' in all_data:
        row = {'Lap': 'GRID'}
        lap_data = all_data['GRID']
        for pos in sorted_positions:
            row[pos] = lap_data.get(pos, '')
        rows.append(row)

    # Затем круги
    for lap in sorted([l for l in all_data.keys() if l != 'GRID' and str(l).isdigit()]):
        row = {'Lap': lap}
        lap_data = all_data[lap]
        for pos in sorted_positions:
            row[pos] = lap_data.get(pos, '')
        rows.append(row)

    df = pd.DataFrame(rows)
    columns = ['Lap'] + sorted_positions
    df = df[columns]

    print(f"   Extracted {len(df)} rows, {len(sorted_positions)} positions")
    return df, columns


def save_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет CSV"""
    if df is None or df.empty:
        print(f"   ERROR: No data to save")
        return False

    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   OK: Saved {output_path.name} ({len(df)} rows)")
    return True


def process_all_lapchart_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает все файлы lapchart с фильтрацией"""

    # Определяем папки для поиска в зависимости от session_filter
    if session_filter == 'race':
        folders_to_check = ['race']
    elif session_filter == 'sprint':
        folders_to_check = ['sprint']
    else:
        folders_to_check = ['race', 'sprint']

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

                # Ищем PDF с lapchart в имени
                pdf_files = list(folder_path.glob("*lapchart*.pdf"))
                if not pdf_files:
                    continue

                csv_file = folder_path / "lapchart.csv"
                if csv_file.exists() and csv_file.stat().st_size > 0:
                    print(f"   SKIP: CSV already exists: {csv_file.name}")
                    skipped += 1
                    continue

                print(f"\n[FOLDER] {year_dir.name}/{gp_dir.name}/{folder}")
                pdf_path = pdf_files[0]

                # Пробуем сначала стандартный парсинг
                df, headers = parse_lapchart(pdf_path)

                # Если не получилось или данных мало, пробуем альтернативный
                if df is None or df.empty:
                    print(f"   Standard parsing failed, trying alternative...")
                    df, headers = parse_lapchart_v2(pdf_path)

                if df is not None and not df.empty:
                    if save_csv(df, csv_file):
                        print(f"   Positions: {len(headers)}")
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
    parser = argparse.ArgumentParser(description='Парсинг lapchart F1')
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
        process_all_lapchart_files(data_dir)
    else:
        process_all_lapchart_files(data_dir,
                                   year_filter=args.year,
                                   race_filter=args.race,
                                   session_filter=args.session)


if __name__ == "__main__":
    main()