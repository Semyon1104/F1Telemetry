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
        print(f"         Поиск гонщиков на странице...")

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
                            print(f"            Найден гонщик: {driver_code} (x={x_pos:.1f}, y={y_pos:.1f})")
                        break
            if debug:
                print(f"         Найдено гонщиков (паттерн 1): {len(drivers)}")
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
                        print(f"            Найден гонщик: {driver_code} (x={x_pos:.1f}, y={y_pos:.1f})")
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
                            print(f"            Найден гонщик: {driver_code} (x={x_pos:.1f}, y={y_pos:.1f})")
                        break

    if debug:
        print(f"         Найдено гонщиков: {len(drivers)}")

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
        print(f"         ⚠️ Файл *fastestlaps*.pdf не найден, фильтрация не будет применяться")
        return None

    pdf_path = fastest_laps_files[0]
    print(f"         📄 Парсим fastest_laps: {pdf_path.name}")

    drivers = set()

    # Словарь для преобразования полных фамилий в коды (первые 3 буквы)
    # На случай если в fastest_laps фамилии написаны полностью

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

                        # Пропускаем заголовок
                        if row[0] and 'NO' in str(row[0]).upper():
                            continue

                        # Проверяем, что это строка с данными (первая колонка - номер)
                        if row[0] and str(row[0]).strip().isdigit():
                            # Извлекаем имя гонщика из колонки Driver (индекс 2)
                            driver_str = str(row[2]).strip()

                            # Примеры форматов:
                            # "12 Kimi ANTONELLI" -> нужно взять ANT (первые 3 буквы фамилии)
                            # "63 George RUSSELL" -> RUS
                            # "44 Lewis HAMILTON" -> HAM

                            # Разделяем строку на части
                            parts = driver_str.split()
                            if len(parts) >= 2:
                                # Последняя часть - это фамилия (может быть с цифрами?)
                                surname = parts[-1]
                                # Берем первые 3 буквы фамилии и переводим в верхний регистр
                                driver_code = surname[:3].upper()
                                drivers.add(driver_code)
                            else:
                                # Если не удалось разделить, пробуем найти 3 заглавные буквы
                                match = re.search(r'([A-Z]{3})', driver_str)
                                if match:
                                    drivers.add(match.group(1))

        print(f"         ✅ Найдено валидных гонщиков из fastest_laps: {len(drivers)}")
        if drivers:
            print(f"            Гонщики: {', '.join(sorted(drivers))}")

        return drivers

    except Exception as e:
        print(f"         ⚠️ Ошибка парсинга fastest_laps: {e}")
        return None


def parse_lap_analysis(pdf_path: Path, valid_drivers=None):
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
                debug = (page_num == 0)
                print(f"\n      📄 Страница {page_num + 1}")

                page = doc[page_num]

                drivers, driver_positions = extract_drivers_from_page(page, debug=debug)

                if not drivers:
                    print(f"         ⚠️ Гонщики не найдены на странице")
                    continue

                tables = page.find_tables()

                if not tables.tables:
                    print(f"         ⚠️ Таблицы не найдены на странице")
                    continue

                print(f"         Найдено гонщиков: {len(drivers)}")
                print(f"         Найдено таблиц: {len(tables.tables)}")

                # Получаем позиции таблиц
                table_positions = []
                for idx, tab in enumerate(tables.tables):
                    x_pos = tab.bbox[0]
                    y_pos = tab.bbox[1]
                    table_positions.append((x_pos, y_pos, idx))
                    if debug:
                        print(f"            Таблица {idx}: x={x_pos:.1f}, y={y_pos:.1f}")

                # Сортируем таблицы по X
                table_positions.sort(key=lambda x: x[0])

                # Сортируем гонщиков по X
                if driver_positions:
                    driver_positions.sort(key=lambda x: x[0])
                    if debug:
                        print(f"\n         Гонщики после сортировки по X:")
                        for x_pos, y_pos, driver in driver_positions:
                            print(f"            {driver}: x={x_pos:.1f}, y={y_pos:.1f}")

                    # Для каждого гонщика находим ближайшие таблицы
                    for driver_x, driver_y, driver in driver_positions:
                        # Фильтруем гонщика, если он не в списке валидных
                        if valid_drivers is not None and driver not in valid_drivers:
                            if debug:
                                print(f"\n         ⏭️ Пропускаем гонщика {driver} (нет в fastest_laps)")
                            continue

                        # Находим таблицы, которые по X ближе всего к гонщику
                        tables_for_driver = []

                        for tab_x, tab_y, tab_idx in table_positions:
                            # Проверяем, что таблица находится под гонщиком (по Y)
                            if abs(tab_y - driver_y) < 100:
                                x_distance = abs(tab_x - driver_x)
                                tables_for_driver.append((x_distance, tab_idx))

                        # Сортируем по расстоянию
                        tables_for_driver.sort(key=lambda x: x[0])

                        if debug:
                            print(f"\n         Обработка гонщика {driver} (x={driver_x:.1f}, y={driver_y:.1f}):")
                            print(f"            Найдено ближайших таблиц: {len(tables_for_driver)}")

                        # Берем первые 2 таблицы (левая и правая часть)
                        if len(tables_for_driver) >= 2:
                            tab_idx1 = tables_for_driver[0][1]
                            tab_idx2 = tables_for_driver[1][1]

                            # Получаем таблицы по индексу из оригинального списка
                            table1 = tables.tables[tab_idx1].extract()
                            table2 = tables.tables[tab_idx2].extract()

                            if debug:
                                print(
                                    f"            Таблица {tab_idx1}: {len(table1)} строк (расстояние={tables_for_driver[0][0]:.1f})")
                                print(
                                    f"            Таблица {tab_idx2}: {len(table2)} строк (расстояние={tables_for_driver[1][0]:.1f})")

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

                                    if debug:
                                        print(f"            Добавлено кругов: {len(laps)}")
                                else:
                                    if debug:
                                        print(f"            Не найдено кругов в таблицах")
                            else:
                                if debug:
                                    print(f"            Нет данных после объединения таблиц")
                        else:
                            if debug:
                                print(f"            Недостаточно таблиц для гонщика")

        if all_drivers_data:
            print(f"\n      📊 Собраны данные для {len(all_drivers_data)} гонщиков")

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
            print(f"      ❌ Нет данных после фильтрации")
            return None

    except Exception as e:
        print(f"      ❌ Ошибка парсинга: {e}")
        import traceback
        traceback.print_exc()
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

                csv_file = folder_path / "race_lap_analysis.csv"
                if csv_file.exists() and csv_file.stat().st_size > 0:
                    print(f"   ⏭️ CSV уже существует, пропускаем: {csv_file.name}")
                    skipped += 1
                    continue

                # Получаем список валидных гонщиков из PDF fastest_laps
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
                    print(f"   ⚠️ Нет файлов покруговки в папке")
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
                    print(f"   📄 Найден PDF: {best_pdf.name}")

                    df = parse_lap_analysis(best_pdf, valid_drivers)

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