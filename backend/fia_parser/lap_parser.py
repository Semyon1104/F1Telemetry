#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pymupdf as fitz
import pandas as pd
import re
from pathlib import Path
import sys
import argparse
import pdfplumber


def time_to_seconds(time_str: str):
    """Преобразует время из формата 1:38.305 в секунды"""
    try:
        if not time_str:
            return None
        time_str = str(time_str).strip()
        if ':' in time_str:
            parts = time_str.split(':')
            if len(parts) == 2:
                minutes, seconds = parts
                return int(minutes) * 60 + float(seconds)
            elif len(parts) == 3:
                return None
        return float(time_str)
    except:
        return None


def extract_drivers_from_page(page, debug=False):
    """Извлекает имена гонщиков со страницы с их позициями"""
    text = page.get_text()
    if not text:
        return [], []

    words = page.get_text("words")
    lines = text.split('\n')
    drivers = []
    driver_positions = []

    if debug:
        print(f"         Searching for drivers on page...")

    for i, line in enumerate(lines):
        if re.search(r'\d+\s+[A-Z][a-z]+\s+[A-Z]+\s+\d+\s+[A-Z][a-z]+\s+[A-Z]+', line):
            driver_pattern = re.finditer(r'(\d+)\s+([A-Z][a-z]+\s+[A-Z]+)', line)
            for match in driver_pattern:
                full_name = match.group(2)
                driver_code = full_name.split()[-1].upper()[:3]
                drivers.append(driver_code)
                for word in words:
                    if driver_code in word[4]:
                        x_pos = word[0]
                        y_pos = word[1]
                        driver_positions.append((x_pos, y_pos, driver_code))
                        if debug:
                            print(f"            Found driver: {driver_code} (x={x_pos:.1f}, y={y_pos:.1f})")
                        break
            if debug:
                print(f"         Found drivers (pattern 1): {len(drivers)}")
            return drivers, driver_positions

    for i, line in enumerate(lines):
        line = line.strip()

        match = re.match(r'^(\d+)\s+([A-Z][a-z]+\s+[A-Z]+)$', line)
        if match:
            full_name = match.group(2)
            driver_code = full_name.split()[-1].upper()[:3]
            drivers.append(driver_code)
            for word in words:
                if driver_code in word[4]:
                    x_pos = word[0]
                    y_pos = word[1]
                    driver_positions.append((x_pos, y_pos, driver_code))
                    if debug:
                        print(f"            Found driver: {driver_code} (x={x_pos:.1f}, y={y_pos:.1f})")
                    break

        elif line.isdigit() and i + 1 < len(lines):
            next_line = lines[i + 1].strip()
            if re.match(r'^[A-Z][a-z]+\s+[A-Z]+$', next_line):
                driver_code = next_line.split()[-1].upper()[:3]
                drivers.append(driver_code)
                for word in words:
                    if driver_code in word[4]:
                        x_pos = word[0]
                        y_pos = word[1]
                        driver_positions.append((x_pos, y_pos, driver_code))
                        if debug:
                            print(f"            Found driver: {driver_code} (x={x_pos:.1f}, y={y_pos:.1f})")
                        break

    if debug:
        print(f"         Found drivers: {len(drivers)}")

    return drivers, driver_positions


def merge_tables(table1, table2):
    """Объединяет две таблицы в одну"""
    if not table1:
        return table2
    if not table2:
        return table1

    data1 = []
    start_idx = 0

    if table1 and len(table1) > 0:
        first_row = table1[0]
        if first_row and len(first_row) >= 2:
            first_cell = str(first_row[0]).strip().upper() if first_row[0] else ''
            second_cell = str(first_row[1]).strip().upper() if len(first_row) > 1 and first_row[1] else ''
            if first_cell == 'LAP' or second_cell == 'TIME' or first_cell == 'LAP TIME':
                start_idx = 1

    data1 = table1[start_idx:] if start_idx < len(table1) else []

    data2 = []
    if table2 and len(table2) > 0:
        first_row = table2[0]
        if first_row and len(first_row) >= 2:
            first_cell = str(first_row[0]).strip().upper() if first_row[0] else ''
            second_cell = str(first_row[1]).strip().upper() if len(first_row) > 1 and first_row[1] else ''
            if first_cell == 'LAP' or second_cell == 'TIME' or first_cell == 'LAP TIME':
                data2 = table2[1:] if len(table2) > 1 else []
            else:
                data2 = table2
        else:
            data2 = table2

    return data1 + data2


def extract_lap_times(merged_data):
    """Извлекает пары (номер круга, время)"""
    laps = {}

    for row in merged_data:
        if row and len(row) >= 2:
            lap_num = str(row[0]).strip() if row[0] else ''
            time_str = str(row[2]).strip() if len(row) > 2 and row[2] else ''

            if lap_num.isdigit() and time_str:
                if ':' in time_str and time_str.count(':') == 2:
                    continue

                lap_int = int(lap_num)
                if time_str != 'P':
                    laps[lap_int] = time_str

    return laps


def format_time(time_str):
    """Форматирует время в формат М.ССС.ССС"""
    if not time_str:
        return ''

    try:
        if ':' in time_str:
            parts = time_str.split(':')
            if len(parts) == 2:
                minutes = parts[0]
                seconds = parts[1]
                return f"{minutes}.{seconds}"
    except:
        pass

    return time_str


def get_valid_drivers_from_fastest_laps(folder_path: Path):
    """Парсит PDF с fastestlaps и возвращает список кодов гонщиков"""
    fastest_laps_files = list(folder_path.glob("*fastestlaps*.pdf"))

    if not fastest_laps_files:
        print(f"         WARNING: File *fastestlaps*.pdf not found, no filtering")
        return None

    pdf_path = fastest_laps_files[0]
    print(f"         Parsing fastest_laps: {pdf_path.name}")

    drivers = set()

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables()
                for table in tables:
                    if not table:
                        continue

                    for row in table:
                        if not row or len(row) < 3:
                            continue

                        # Skip header
                        if row[0] and 'NO' in str(row[0]).upper():
                            continue

                        # Check if this is a data row
                        if row[0] and str(row[0]).strip().isdigit():
                            driver_str = str(row[2]).strip()

                            parts = driver_str.split()
                            if len(parts) >= 2:
                                surname = parts[-1]
                                driver_code = surname[:3].upper()
                                drivers.add(driver_code)
                            else:
                                match = re.search(r'([A-Z]{3})', driver_str)
                                if match:
                                    drivers.add(match.group(1))

        print(f"         Found valid drivers from fastest_laps: {len(drivers)}")
        if drivers:
            print(f"            Drivers: {', '.join(sorted(drivers))}")

        return drivers

    except Exception as e:
        print(f"         ERROR parsing fastest_laps: {e}")
        return None


def parse_lap_analysis(pdf_path: Path, valid_drivers=None):
    """Парсит PDF с покруговкой"""
    print(f"      Parsing: {pdf_path.name}")

    if not pdf_path.exists():
        print(f"      ERROR: File not found")
        return None

    all_drivers_data = {}
    all_drivers_order = []

    try:
        with fitz.open(pdf_path) as doc:
            for page_num in range(len(doc)):
                page = doc[page_num]

                drivers, driver_positions = extract_drivers_from_page(page, debug=False)

                if not drivers:
                    continue

                tables = page.find_tables()

                if not tables.tables:
                    continue

                table_positions = []
                for idx, tab in enumerate(tables.tables):
                    x_pos = tab.bbox[0]
                    y_pos = tab.bbox[1]
                    table_positions.append((x_pos, y_pos, idx))

                table_positions.sort(key=lambda x: x[0])

                if driver_positions:
                    driver_positions.sort(key=lambda x: x[0])

                    for driver_x, driver_y, driver in driver_positions:
                        if valid_drivers is not None and driver not in valid_drivers:
                            continue

                        tables_for_driver = []

                        for tab_x, tab_y, tab_idx in table_positions:
                            if abs(tab_y - driver_y) < 100:
                                x_distance = abs(tab_x - driver_x)
                                tables_for_driver.append((x_distance, tab_idx))

                        tables_for_driver.sort(key=lambda x: x[0])

                        if len(tables_for_driver) >= 2:
                            tab_idx1 = tables_for_driver[0][1]
                            tab_idx2 = tables_for_driver[1][1]

                            table1 = tables.tables[tab_idx1].extract()
                            table2 = tables.tables[tab_idx2].extract()

                            merged_data = merge_tables(table1, table2)

                            if merged_data:
                                laps = extract_lap_times(merged_data)

                                if laps:
                                    if driver not in all_drivers_data:
                                        all_drivers_data[driver] = {}
                                        if driver not in all_drivers_order:
                                            all_drivers_order.append(driver)

                                    for lap, time_str in laps.items():
                                        all_drivers_data[driver][lap] = format_time(time_str)

        if all_drivers_data:
            all_laps = set()
            for driver_data in all_drivers_data.values():
                all_laps.update(driver_data.keys())

            sorted_laps = sorted(all_laps)

            data = {'Lap': sorted_laps}

            for driver in all_drivers_order:
                if driver in all_drivers_data:
                    driver_col = []
                    for lap in sorted_laps:
                        time_val = all_drivers_data[driver].get(lap, '')
                        driver_col.append(time_val)
                    data[driver] = driver_col

            df = pd.DataFrame(data)
            return df
        else:
            return None

    except Exception as e:
        print(f"      ERROR parsing: {e}")
        return None


def save_lap_times_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет времена кругов в CSV"""
    if df is None or df.empty:
        print(f"   ERROR: No data to save")
        return False

    df.to_csv(output_path, sep=';', index=False, encoding='utf-8-sig')
    print(f"   CSV saved: {output_path.name}")
    print(f"      Laps: {len(df)}")
    print(f"      Drivers: {len(df.columns) - 1}")
    return True


def process_all_lap_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    if session_filter == 'race':
        folders_to_check = ['race']
    elif session_filter == 'sprint':
        folders_to_check = ['sprint']
    elif session_filter == 'practice_1':
        folders_to_check = ['practice_1']  # практики используют ту же логику, что и гонка
    elif session_filter == 'practice_2':
        folders_to_check = ['practice_2']
    elif session_filter == 'practice_3':
        folders_to_check = ['practice_3']
    else:
        folders_to_check = ['race', 'sprint', 'practice_1', 'practice_2', 'practice_3']


    print(f"\n{'=' * 60}")
    print(f"SEARCHING FOR LAP ANALYSIS FILES")
    print(f"{'=' * 60}")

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

                print(f"\nFOLDER: {year_dir.name}/{gp_dir.name}/{folder}")

                csv_file = folder_path / "race_lap_analysis.csv"
                if csv_file.exists() and csv_file.stat().st_size > 0:
                    print(f"   SKIP: CSV already exists: {csv_file.name}")
                    skipped += 1
                    continue

                valid_drivers = get_valid_drivers_from_fastest_laps(folder_path)

                pdf_files = []
                pdf_files.extend(folder_path.glob("*lapanalysis*.pdf"))
                pdf_files.extend(folder_path.glob("*lap*analysis*.pdf"))
                pdf_files.extend(folder_path.glob("*racelapanalysis*.pdf"))
                for pdf in folder_path.glob("*.pdf"):
                    if 'lap' in pdf.name.lower() and 'qualifying' not in pdf.name.lower():
                        pdf_files.append(pdf)

                pdf_files = list(set(pdf_files))

                if not pdf_files:
                    print(f"   WARNING: No lap analysis PDF files found")
                    continue

                best_pdf = None
                for pdf in pdf_files:
                    if 'lapanalysis' in pdf.name.lower():
                        best_pdf = pdf
                        break
                if not best_pdf:
                    for pdf in pdf_files:
                        if 'lap' in pdf.name.lower() and 'analysis' in pdf.name.lower():
                            best_pdf = pdf
                            break
                if not best_pdf and pdf_files:
                    best_pdf = pdf_files[0]

                if best_pdf:
                    print(f"   PDF found: {best_pdf.name}")

                    df = parse_lap_analysis(best_pdf, valid_drivers)

                    if df is not None and not df.empty:
                        if save_lap_times_csv(df, csv_file):
                            processed += 1
                        else:
                            errors += 1
                    else:
                        print(f"   WARNING: Failed to parse PDF: {best_pdf.name}")
                        errors += 1

    print(f"\n{'=' * 60}")
    print("RESULTS:")
    print(f"{'=' * 60}")
    print(f"Successfully processed: {processed}")
    print(f"Skipped (already exists): {skipped}")
    print(f"Errors: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг покруговки F1')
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
        process_all_lap_files(data_dir)
    else:
        process_all_lap_files(data_dir,
                              year_filter=args.year,
                              race_filter=args.race,
                              session_filter=args.session)

if __name__ == "__main__":
    main()