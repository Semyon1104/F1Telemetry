#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import argparse
import re


def parse_qualifying_sector_analysis(pdf_path: Path):
    """Парсит квалификационные PDF с анализом секторов (несколько гонщиков на странице)"""
    all_data = []

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                text = page.extract_text()
                if not text:
                    continue

                # Находим ВСЕХ гонщиков на странице в порядке их появления
                drivers_on_page = []

                # Ищем строки с номерами и именами гонщиков
                lines = text.split('\n')
                for line in lines:
                    # Шаблон: номер + имя + фамилия (может быть несколько в строке)
                    matches = re.findall(r'(\d+)\s+([A-Z][a-z]+\s+[A-Z]+)', line)
                    for match in matches:
                        drivers_on_page.append(match[1])

                print(f"   Page {page_num}: found drivers: {drivers_on_page}")

                # Извлекаем все таблицы на странице
                tables = page.extract_tables()

                # Фильтруем валидные таблицы (не пустые, с данными)
                valid_tables = []
                for table in tables:
                    if table and len(table) >= 2:
                        has_data = False
                        for row in table[1:]:
                            if row and len(row) > 0 and row[0] and re.match(r'^\d+', str(row[0]).strip()):
                                has_data = True
                                break
                        if has_data:
                            valid_tables.append(table)

                print(f"   Found {len(valid_tables)} valid tables")

                # Связываем гонщиков с таблицами по порядку
                for idx, driver in enumerate(drivers_on_page):
                    if idx >= len(valid_tables):
                        print(f"   WARNING: No table for driver {driver} (index {idx})")
                        continue

                    table = valid_tables[idx]
                    if not table or len(table) < 2:
                        continue

                    # Пропускаем заголовок (первая строка)
                    for row_idx, row in enumerate(table[1:], 1):
                        if not row or len(row) < 2:
                            continue

                        first_cell = str(row[0]).strip() if row[0] else ''
                        if not first_cell:
                            continue

                        # Пропускаем строки с временем суток
                        if re.match(r'\d{2}:\d{2}:\d{2}', first_cell):
                            continue

                        last_cell = str(row[-1]).strip() if row[-1] else ''
                        if re.match(r'\d{2}:\d{2}:\d{2}', last_cell):
                            continue

                        lap_match = re.match(r'(\d+)', first_cell)
                        if not lap_match:
                            continue
                        lap = int(lap_match.group(1))

                        row_data = {'Driver': driver, 'Lap': lap}
                        for i, cell in enumerate(row):
                            col_name = f'Col_{i}'
                            cell_value = str(cell).strip() if cell else ''
                            row_data[col_name] = cell_value

                        all_data.append(row_data)

    except Exception as e:
        print(f"   ERROR parsing qualifying {pdf_path}: {e}")
        return None

    if not all_data:
        return None

    df = pd.DataFrame(all_data)
    return df


def parse_race_sector_analysis(pdf_path: Path):
    """Парсит гоночные PDF с анализом секторов (1 гонщик на странице, много кругов)"""
    all_data = []
    current_driver = None
    driver_rows = []
    headers = None

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                text = page.extract_text()
                if not text:
                    continue

                # Ищем имя гонщика
                lines = text.split('\n')
                for line in lines:
                    m = re.match(r'^\d+\s+([A-Z][a-z]+\s+[A-Z]+)', line)
                    if m:
                        if current_driver and driver_rows:
                            driver_rows.sort(key=lambda x: x.get('Lap', 0))
                            for row in driver_rows:
                                all_data.append(row)
                        current_driver = m.group(1)
                        driver_rows = []
                        print(f"   Driver found: {current_driver}")
                        break

                tables = page.extract_tables()
                for table in tables:
                    if not table or len(table) < 2:
                        continue

                    if headers is None:
                        first_row = table[0]
                        if first_row and len(first_row) > 0:
                            if any('LAP' in str(cell).upper() for cell in first_row if cell):
                                headers = [str(cell).strip() if cell else f'Col_{i}' for i, cell in enumerate(first_row)]
                            else:
                                headers = [f'Col_{i}' for i in range(len(first_row))]
                        else:
                            headers = [f'Col_{i}' for i in range(len(first_row))]

                    for row in table[1:]:
                        if not row or len(row) < 2:
                            continue

                        lap_raw = str(row[0]).strip() if row[0] else ''
                        if not lap_raw:
                            continue

                        lap_match = re.match(r'(\d+)', lap_raw)
                        if not lap_match:
                            continue
                        lap = int(lap_match.group(1))

                        last_cell = str(row[-1]).strip() if row[-1] else ''
                        if re.match(r'\d{2}:\d{2}:\d{2}', last_cell):
                            continue

                        row_data = {'Driver': current_driver, 'Lap': lap}
                        for i, cell in enumerate(row):
                            if i == 0:
                                continue
                            col_name = headers[i] if i < len(headers) else f'Col_{i}'
                            row_data[col_name] = str(cell).strip() if cell else ''
                        driver_rows.append(row_data)

            if current_driver and driver_rows:
                driver_rows.sort(key=lambda x: x.get('Lap', 0))
                for row in driver_rows:
                    all_data.append(row)

    except Exception as e:
        print(f"   ERROR parsing race {pdf_path}: {e}")
        return None

    if not all_data:
        return None

    df = pd.DataFrame(all_data)
    df = df.sort_values(['Driver', 'Lap']).reset_index(drop=True)
    return df


def process_all_sector_analysis_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает все файлы sector analysis с фильтрацией"""

    # Определяем папки для поиска в зависимости от session_filter
    if session_filter == 'race':
        folders_to_check = {'race': 'race'}
    elif session_filter == 'sprint':
        folders_to_check = {'sprint': 'race'}
    elif session_filter == 'qualifying':
        folders_to_check = {'qualifying': 'qualifying'}
    elif session_filter == 'sprint_qualifying':
        folders_to_check = {'sprint qualifying': 'qualifying'}
    elif session_filter == 'practice_1':
        folders_to_check = {'practice_1': 'qualifying'}
    elif session_filter == 'practice_2':
        folders_to_check = {'practice_2': 'qualifying'}
    elif session_filter == 'practice_3':
        folders_to_check = {'practice_3': 'qualifying'}
    else:
        # Все папки, включая практики
        folders_to_check = {
            'race': 'race',
            'sprint': 'race',
            'qualifying': 'qualifying',
            'sprint qualifying': 'qualifying',
            'practice_1': 'qualifying',
            'practice_2': 'qualifying',
            'practice_3': 'qualifying',
        }

    print(f"\n{'=' * 60}")
    print(f"[SEARCH] ПОИСК ФАЙЛОВ SECTOR ANALYSIS")
    print(f"{'=' * 60}")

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

            for folder, mode in folders_to_check.items():
                folder_path = gp_dir / folder
                if not folder_path.exists():
                    continue

                pdf_files = list(folder_path.glob("*[Ss]ector*[Aa]nalysis*.pdf"))
                pdf_files += list(folder_path.glob("*[Ss]ector[Aa]nalysis*.pdf"))

                if not pdf_files:
                    continue

                print(f"\n[FOLDER] {year_dir.name}/{gp_dir.name}/{folder}")

                csv_file = folder_path / "sector_analysis.csv"

                for pdf_file in pdf_files:
                    print(f"   [FILE] Найден PDF: {pdf_file.name}")

                    if mode == 'race':
                        df = parse_race_sector_analysis(pdf_file)
                    else:
                        df = parse_qualifying_sector_analysis(pdf_file)

                    if df is not None and not df.empty:
                        df = df.fillna('')
                        df = df.drop_duplicates()
                        df.to_csv(csv_file, index=False, encoding='utf-8-sig')
                        print(f"   [OK] CSV сохранён: {csv_file.name} ({len(df)} записей)")
                        processed += 1
                        break
                    else:
                        print(f"   [WARN] Не удалось распарсить PDF")
                        errors += 1

    print(f"\n{'=' * 60}")
    print("[STATS] ИТОГИ:")
    print(f"{'=' * 60}")
    print(f"[OK] Успешно обработано: {processed}")
    print(f"[ERROR] Ошибок: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг sector analysis F1')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session', help='Тип сессии (race/sprint/qualifying/sprint_qualifying/practice_1/practice_2/practice_3)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"[ERROR] Папка с данными не найдена: {data_dir}")
        sys.exit(1)

    print(f"[INFO] Папка с данными: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        process_all_sector_analysis_files(data_dir)
    else:
        process_all_sector_analysis_files(data_dir,
                                          year_filter=args.year,
                                          race_filter=args.race,
                                          session_filter=args.session)


if __name__ == "__main__":
    main()