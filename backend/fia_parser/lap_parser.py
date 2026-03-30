#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pymupdf as fitz
import pandas as pd
import re
from pathlib import Path
import sys
import argparse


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


def extract_drivers_from_page(page):
    """Извлекает имена гонщиков со страницы"""
    text = page.get_text()
    if not text:
        return []

    lines = text.split('\n')
    drivers = []

    for line in lines:
        if re.search(r'\d+\s+[A-Z][a-z]+\s+[A-Z]+\s+\d+\s+[A-Z][a-z]+\s+[A-Z]+', line):
            driver_pattern = re.finditer(r'(\d+)\s+([A-Z][a-z]+\s+[A-Z]+)', line)
            for match in driver_pattern:
                full_name = match.group(2)
                driver_code = full_name.split()[-1].upper()[:3]
                drivers.append(driver_code)
            return drivers

    for i, line in enumerate(lines):
        line = line.strip()

        match = re.match(r'^(\d+)\s+([A-Z][a-z]+\s+[A-Z]+)$', line)
        if match:
            full_name = match.group(2)
            driver_code = full_name.split()[-1].upper()[:3]
            drivers.append(driver_code)

        elif line.isdigit() and i + 1 < len(lines):
            next_line = lines[i + 1].strip()
            if re.match(r'^[A-Z][a-z]+\s+[A-Z]+$', next_line):
                driver_code = next_line.split()[-1].upper()[:3]
                drivers.append(driver_code)

    return drivers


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


def parse_lap_analysis(pdf_path: Path):
    """Парсит PDF с покруговкой"""
    print(f"      🔍 Парсим: {pdf_path.name}")

    if not pdf_path.exists():
        print(f"      ❌ Файл не существует")
        return None

    all_drivers_data = {}
    all_drivers_order = []

    try:
        with fitz.open(pdf_path) as doc:
            for page_num in range(len(doc)):
                page = doc[page_num]

                drivers = extract_drivers_from_page(page)

                if not drivers:
                    continue

                tables = page.find_tables()

                if not tables.tables:
                    continue

                for driver_idx, driver in enumerate(drivers):
                    table_idx1 = driver_idx * 2
                    table_idx2 = driver_idx * 2 + 1

                    table1 = tables.tables[table_idx1].extract() if table_idx1 < len(tables.tables) else None
                    table2 = tables.tables[table_idx2].extract() if table_idx2 < len(tables.tables) else None

                    merged_data = merge_tables(table1, table2)

                    if merged_data:
                        laps = extract_lap_times(merged_data)

                        if laps:
                            if driver not in all_drivers_data:
                                all_drivers_data[driver] = {}
                                all_drivers_order.append(driver)

                            for lap, time_str in laps.items():
                                all_drivers_data[driver][lap] = format_time(time_str)

        if all_drivers_data:
            all_laps = set()
            for driver_data in all_drivers_data.values():
                all_laps.update(driver_data.keys())

            sorted_laps = sorted(all_laps)

            data = {'Круг': sorted_laps}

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
        print(f"      ❌ Ошибка парсинга: {e}")
        return None


def save_lap_times_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет времена кругов в CSV"""
    if df is None or df.empty:
        print(f"   ❌ Нет данных для сохранения")
        return False

    df.to_csv(output_path, sep=';', index=False, encoding='utf-8-sig')
    print(f"   ✅ CSV сохранён: {output_path.name}")
    print(f"      Круги: {len(df)}")
    print(f"      Гонщики: {len(df.columns) - 1}")
    return True


def process_all_lap_files(data_dir: Path):
    """Обрабатывает все файлы покруговки"""

    folders_to_check = ['race', 'sprint']

    print(f"\n{'=' * 60}")
    print(f"🔍 ПОИСК ФАЙЛОВ ПОКРУГОВКИ")
    print(f"{'=' * 60}")

    processed = 0
    skipped = 0
    errors = 0

    for year_dir in data_dir.iterdir():
        if not year_dir.is_dir() or not year_dir.name.isdigit():
            continue

        for gp_dir in year_dir.iterdir():
            if not gp_dir.is_dir():
                continue

            for folder in folders_to_check:
                folder_path = gp_dir / folder
                if not folder_path.exists():
                    continue

                print(f"\n📁 {year_dir.name}/{gp_dir.name}/{folder}")

                # Проверяем, есть ли уже CSV
                csv_file = folder_path / "race_lap_analysis.csv"
                if csv_file.exists() and csv_file.stat().st_size > 0:
                    print(f"   ⏭️ CSV уже существует, пропускаем: {csv_file.name}")
                    skipped += 1
                    continue

                # Ищем файлы покруговки - расширенный поиск
                pdf_files = []
                # Вариант 1: *lapanalysis*.pdf
                pdf_files.extend(folder_path.glob("*lapanalysis*.pdf"))
                # Вариант 2: *lap*analysis*.pdf
                pdf_files.extend(folder_path.glob("*lap*analysis*.pdf"))
                # Вариант 3: *racelapanalysis*.pdf
                pdf_files.extend(folder_path.glob("*racelapanalysis*.pdf"))
                # Вариант 4: любой PDF, содержащий lap в имени, но не qualifying
                for pdf in folder_path.glob("*.pdf"):
                    if 'lap' in pdf.name.lower() and 'qualifying' not in pdf.name.lower():
                        pdf_files.append(pdf)

                # Удаляем дубликаты
                pdf_files = list(set(pdf_files))

                if not pdf_files:
                    print(f"   ⚠️ Нет файлов покруговки в папке")
                    continue

                # Выбираем файл, который больше всего похож на покруговку
                # Обычно это файл с "lapanalysis" в имени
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
                    print(f"   📄 Найден PDF: {best_pdf.name}")

                    df = parse_lap_analysis(best_pdf)

                    if df is not None and not df.empty:
                        if save_lap_times_csv(df, csv_file):
                            processed += 1
                        else:
                            errors += 1
                    else:
                        print(f"   ⚠️ Не удалось распарсить PDF: {best_pdf.name}")
                        errors += 1

    print(f"\n{'=' * 60}")
    print("📊 ИТОГИ:")
    print(f"{'=' * 60}")
    print(f"✅ Успешно обработано: {processed}")
    print(f"⏭️ Пропущено (уже есть): {skipped}")
    print(f"❌ Ошибок: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг покруговки F1')
    parser.add_argument('--all', action='store_true', help='Обработать все')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"❌ Папка с данными не найдена: {data_dir}")
        sys.exit(1)

    print(f"📁 Папка с данными: {data_dir}")
    process_all_lap_files(data_dir)


if __name__ == "__main__":
    main()