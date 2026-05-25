#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import argparse
import re


def parse_history_chart(pdf_path: Path):
    """Парсит PDF с историей гонки/спринта (Race/Sprint History Chart)"""
    all_data = []

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                print(f"   📄 Страница {page_num}...")

                tables = page.extract_tables()

                # На странице 5 таблиц (по одной на каждый круг)
                for table_idx, table in enumerate(tables):
                    if not table or len(table) < 2:
                        continue

                    # Номер круга определяется по позиции таблицы на странице
                    lap_number = table_idx + 1 + ((page_num - 1) * 5)

                    for row in table:
                        if not row or len(row) < 3:
                            continue

                        # Пропускаем заголовки
                        if row[0] and 'LAP' in str(row[0]).upper():
                            continue

                        # Очищаем значения
                        driver_no = str(row[0]).strip() if row[0] else ''
                        gap = str(row[1]).strip() if len(row) > 1 and row[1] else ''
                        lap_time = str(row[2]).strip() if len(row) > 2 and row[2] else ''

                        # Проверяем, что номер гонщика - число
                        if driver_no and driver_no.isdigit():
                            all_data.append({
                                'Lap': lap_number,
                                'DriverNo': driver_no,
                                'Gap': gap if gap else '',
                                'LapTime': lap_time,
                            })

    except Exception as e:
        print(f"   [ERROR] Ошибка парсинга {pdf_path}: {e}")
        return None

    return pd.DataFrame(all_data)


def save_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет CSV"""
    if df is None or df.empty:
        print(f"   [ERROR] Нет данных для сохранения")
        return False

    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   [OK] CSV сохранён: {output_path.name}")
    print(f"      Записей: {len(df)}")
    return True


def process_all_history_chart_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает все файлы historychart с фильтрацией"""

    # Определяем папки для поиска в зависимости от session_filter
    if session_filter == 'race':
        folders_to_check = ['race']
    elif session_filter == 'sprint':
        folders_to_check = ['sprint']
    else:
        folders_to_check = ['race', 'sprint']

    print(f"\n{'=' * 60}")
    print(f"[SEARCH] ПОИСК ФАЙЛОВ HISTORY CHART")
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

                print(f"\n[FOLDER] {year_dir.name}/{gp_dir.name}/{folder}")

                csv_file = folder_path / "history_chart.csv"

                # Ищем файлы с historychart в имени (racehistorychart или sprinthistorychart)
                pdf_files = list(folder_path.glob("*historychart*.pdf"))

                if not pdf_files:
                    print(f"   [WARN] Нет PDF файлов historychart в папке")
                    continue

                for pdf_file in pdf_files:
                    print(f"   [FILE] Найден PDF: {pdf_file.name}")

                    # Проверяем, есть ли уже CSV
                    if csv_file.exists() and csv_file.stat().st_size > 0:
                        print(f"   [SKIP] CSV уже существует, пропускаем: {csv_file.name}")
                        skipped += 1
                        continue

                    df = parse_history_chart(pdf_file)

                    if df is not None and not df.empty:
                        if save_csv(df, csv_file):
                            processed += 1
                            break
                        else:
                            errors += 1
                    else:
                        print(f"   [WARN] Не удалось распарсить PDF")
                        errors += 1

    print(f"\n{'=' * 60}")
    print("[STATS] ИТОГИ:")
    print(f"{'=' * 60}")
    print(f"[OK] Успешно обработано: {processed}")
    print(f"[SKIP] Пропущено (уже есть): {skipped}")
    print(f"[ERROR] Ошибок: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг History Chart F1 (Race/Sprint)')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session', help='Тип сессии (race/sprint/qualifying/sprint_qualifying)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"[ERROR] Папка с данными не найдена: {data_dir}")
        sys.exit(1)

    print(f"[INFO] Папка с данными: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        process_all_history_chart_files(data_dir)
    else:
        process_all_history_chart_files(data_dir,
                                        year_filter=args.year,
                                        race_filter=args.race,
                                        session_filter=args.session)


if __name__ == "__main__":
    main()