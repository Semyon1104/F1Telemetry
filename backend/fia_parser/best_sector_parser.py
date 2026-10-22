#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import re
import argparse


def parse_best_sector_times(pdf_path: Path):
    """Парсит PDF с лучшими временами по секторам"""

    print(f"   Parsing: {pdf_path.name}")

    sector_data = {
        'Sector1': [],
        'Sector2': [],
        'Sector3': []
    }

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                print(f"   Page {page_num}...")

                tables = page.extract_tables()

                if len(tables) >= 3:
                    # Таблица 1 - Sector 1 (4 колонки: Pos, No, Driver, Time)
                    if tables[0] and len(tables[0]) > 0:
                        for row in tables[0]:
                            if row and len(row) >= 4 and row[0] and str(row[0]).strip().isdigit():
                                sector_data['Sector1'].append({
                                    'Pos': str(row[0]).strip(),
                                    'No': str(row[1]).strip() if row[1] else '',
                                    'Driver': str(row[2]).strip() if row[2] else '',
                                    'Time': str(row[3]).strip() if row[3] else ''
                                })

                    # Таблица 2 - Sector 2 (3 колонки: No, Driver, Time)
                    if tables[1] and len(tables[1]) > 0:
                        for row in tables[1]:
                            if row and len(row) >= 3 and row[0] and str(row[0]).strip():
                                sector_data['Sector2'].append({
                                    'Pos': '',
                                    'No': str(row[0]).strip(),
                                    'Driver': str(row[1]).strip() if row[1] else '',
                                    'Time': str(row[2]).strip() if row[2] else ''
                                })
                        # Добавляем позиции в Sector 2
                        for idx, item in enumerate(sector_data['Sector2'], 1):
                            item['Pos'] = str(idx)

                    # Таблица 3 - Sector 3 (3 колонки: No, Driver, Time)
                    if tables[2] and len(tables[2]) > 0:
                        for row in tables[2]:
                            if row and len(row) >= 3 and row[0] and str(row[0]).strip():
                                sector_data['Sector3'].append({
                                    'Pos': '',
                                    'No': str(row[0]).strip(),
                                    'Driver': str(row[1]).strip() if row[1] else '',
                                    'Time': str(row[2]).strip() if row[2] else ''
                                })
                        # Добавляем позиции в Sector 3
                        for idx, item in enumerate(sector_data['Sector3'], 1):
                            item['Pos'] = str(idx)

    except Exception as e:
        print(f"   ERROR parsing {pdf_path}: {e}")
        return None

    if not any(sector_data.values()):
        print(f"   WARNING: No data extracted")
        return None

    return sector_data


def save_single_csv(sector_data: dict, output_path: Path):
    """Сохраняет все сектора в один CSV с колонкой Sector"""

    if not sector_data:
        return False

    combined_data = []
    for sector_name, data in sector_data.items():
        for item in data:
            combined_data.append({
                'Sector': sector_name.replace('Sector', ''),
                'Pos': item['Pos'],
                'No': item['No'],
                'Driver': item['Driver'],
                'Time': item['Time']
            })

    df = pd.DataFrame(combined_data)
    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   OK: Saved {output_path.name} ({len(df)} records)")
    return True


def process_all_best_sector_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает все файлы bestsectortimes с фильтрацией"""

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
        folders_to_check = ['practice_1']  # практики используют ту же логику, что и гонка
    elif session_filter == 'practice_2':
        folders_to_check = ['practice_2']
    elif session_filter == 'practice_3':
        folders_to_check = ['practice_3']
    else:
        folders_to_check = ['race', 'sprint', 'qualifying', 'sprint qualifying', 'practice_1', 'practice_2', 'practice_3']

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

                # Ищем PDF с bestsectortimes в имени
                pdf_files = list(folder_path.glob("*bestsectortimes*.pdf"))
                if not pdf_files:
                    pdf_files = list(folder_path.glob("*best_sector_times*.pdf"))
                if not pdf_files:
                    continue

                csv_file = folder_path / "best_sector_times.csv"

                print(f"\n[FOLDER] {year_dir.name}/{gp_dir.name}/{folder}")
                pdf_path = pdf_files[0]

                sector_data = parse_best_sector_times(pdf_path)

                if sector_data and any(sector_data.values()):
                    if save_single_csv(sector_data, csv_file):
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
    parser = argparse.ArgumentParser(description='Парсинг лучших секторов F1')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session', help='Тип сессии (race/sprint/qualifying/sprint_qualifying/practice_1/practice_2/practice_3)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"ERROR: Data folder not found: {data_dir}")
        sys.exit(1)

    print(f"Data folder: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        process_all_best_sector_files(data_dir)
    else:
        process_all_best_sector_files(data_dir,
                                      year_filter=args.year,
                                      race_filter=args.race,
                                      session_filter=args.session)


if __name__ == "__main__":
    main()