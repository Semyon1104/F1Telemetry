#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import argparse
import re


def _time_to_seconds(value: object) -> float | None:
    text = str(value).strip() if value is not None else ""
    if not text or text.upper() == "PIT":
        return None
    try:
        if ":" in text:
            parts = text.split(":")
            if len(parts) == 2:
                return int(parts[0]) * 60 + float(parts[1])
            if len(parts) == 3:
                return int(parts[0]) * 3600 + int(parts[1]) * 60 + float(parts[2])
        return float(text)
    except (TypeError, ValueError):
        return None


def _merge_duplicate_laps(dataframe: pd.DataFrame) -> tuple[pd.DataFrame, int]:
    merged: dict[tuple[int, str], dict[str, object]] = {}
    order: list[tuple[int, str]] = []

    for record in dataframe.to_dict(orient="records"):
        key = (int(record["Lap"]), str(record["DriverNo"]))
        if key not in merged:
            merged[key] = dict(record)
            order.append(key)
            continue

        current = merged[key]
        current_gap = str(current.get("Gap") or "").strip()
        next_gap = str(record.get("Gap") or "").strip()
        if current_gap.upper() == "PIT" or next_gap.upper() == "PIT":
            current["Gap"] = "PIT"
        elif not current_gap and next_gap:
            current["Gap"] = next_gap

        current_time = _time_to_seconds(current.get("LapTime"))
        next_time = _time_to_seconds(record.get("LapTime"))
        if current_time is None and next_time is not None:
            current["LapTime"] = record["LapTime"]
        elif current_time is not None and next_time is not None and next_time < current_time:
            current["LapTime"] = record["LapTime"]

    result = pd.DataFrame(
        [merged[key] for key in order],
        columns=dataframe.columns,
    )
    return result, len(dataframe) - len(result)


def parse_history_chart(pdf_path: Path):
    """Парсит PDF с историей гонки/спринта (Race/Sprint History Chart)"""
    all_data = []

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page_num, page in enumerate(pdf.pages, 1):
                print(f"   [PAGE] Страница {page_num}...")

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
                        if "PIT" in gap.upper():
                            gap = "PIT"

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

    df = pd.DataFrame(all_data)
    if not df.empty:
        df, duplicate_count = _merge_duplicate_laps(df)
        if duplicate_count:
            print(f'   [WARN] Duplicate driver/lap rows merged: {duplicate_count}')

    return df


def save_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет CSV"""
    if df is None or df.empty:
        print(f"   [ERROR] Нет данных для сохранения")
        return False

    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   [OK] CSV сохранён: {output_path.name}")
    print(f"      Записей: {len(df)}")
    return True


def process_all_history_chart_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None, force=False):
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
                    if not force and csv_file.exists() and csv_file.stat().st_size > 0:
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

    return errors


def main():
    parser = argparse.ArgumentParser(description='Парсинг History Chart F1 (Race/Sprint)')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session', help='Тип сессии (race/sprint/qualifying/sprint_qualifying)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    parser.add_argument('--force', action='store_true', help='Пересоздать CSV, даже если он уже существует')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"[ERROR] Папка с данными не найдена: {data_dir}")
        sys.exit(1)

    print(f"[INFO] Папка с данными: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        errors = process_all_history_chart_files(data_dir, force=args.force)
    else:
        errors = process_all_history_chart_files(data_dir,
                                            year_filter=args.year,
                                            race_filter=args.race,
                                            session_filter=args.session,
                                            force=args.force)

    if errors:
        sys.exit(1)


if __name__ == "__main__":
    main()
