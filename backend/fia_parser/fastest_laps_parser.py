#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import argparse


def parse_fastest_laps(pdf_path: Path):
    """Парсит PDF с самыми быстрыми кругами"""
    data = []

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables()
                for table in tables:
                    if not table:
                        continue

                    for row in table:
                        if not row or len(row) < 13:
                            continue

                        # Пропускаем заголовок
                        if row[0] and 'NO' in str(row[0]).upper():
                            continue

                        # Проверяем, что это строка с данными
                        if row[0] and str(row[0]).strip().isdigit():
                            data.append({
                                'Pos': str(row[0]).strip(),
                                'No': str(row[1]).strip(),
                                'Driver': str(row[2]).strip(),
                                'Time': str(row[7]).strip(),
                                'ON': str(row[8]).strip(),
                                'Gap': str(row[9]).strip() if len(row) > 10 and row[9] else '',
                                'Int': str(row[10]).strip() if len(row) > 10 and row[10] else '',
                                'KM/H': str(row[11]).strip() if len(row) > 12 and row[11] else '',
                            })
    except Exception as e:
        print(f"   [ERROR] {e}")
        return None

    return pd.DataFrame(data)


def save_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет CSV"""
    if df is None or df.empty:
        print(f"   [ERROR] Нет данных")
        return False

    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   [OK] Сохранён: {output_path.name} ({len(df)} записей)")
    return True


def process_all_fastest_laps_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает файлы fastest laps с возможностью фильтрации"""

    # Определяем папки для поиска в зависимости от session_filter
    if session_filter == 'race':
        folders_to_check = ['race']
    elif session_filter == 'sprint':
        folders_to_check = ['sprint']
    else:
        folders_to_check = ['race', 'sprint']

    processed = 0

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

                pdf_files = list(folder_path.glob("*fastestlaps*.pdf"))
                if not pdf_files:
                    continue

                for pdf_file in pdf_files:
                    print(f"\n[FILE] {year_dir.name}/{gp_dir.name}/{folder}/{pdf_file.name}")

                    csv_file = folder_path / "race_fastest_laps.csv"
                    if csv_file.exists():
                        print(f"   [SKIP] CSV уже есть")
                        continue

                    df = parse_fastest_laps(pdf_file)
                    if df is not None and not df.empty:
                        if save_csv(df, csv_file):
                            processed += 1

    print(f"\n[OK] Обработано: {processed}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг быстрых кругов F1')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session', help='Тип сессии (race/sprint/qualifying/sprint_qualifying)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    args = parser.parse_args()

    data_dir = Path(__file__).parent.parent / "data"

    if not data_dir.exists():
        print(f"[ERROR] Папка не найдена: {data_dir}")
        sys.exit(1)

    print(f"[INFO] Папка с данными: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        process_all_fastest_laps_files(data_dir)
    else:
        process_all_fastest_laps_files(data_dir,
                                       year_filter=args.year,
                                       race_filter=args.race,
                                       session_filter=args.session)


if __name__ == "__main__":
    main()