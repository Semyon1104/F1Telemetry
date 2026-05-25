#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import argparse


def parse_qualifying(pdf_path: Path):
    """Парсит PDF с классификацией квалификации"""
    data = []

    try:
        with pdfplumber.open(pdf_path) as pdf:
            for page in pdf.pages:
                tables = page.extract_tables()
                for table in tables:
                    if not table:
                        continue
                    for row in table:
                        if not row or len(row) < 6:
                            continue
                        if row[0] and row[0].strip().isdigit() and row[1] and row[2]:
                            data.append({
                                'Pos': row[0].strip(),
                                'No': row[1].strip(),
                                'Driver': row[2].strip(),
                                'Q1_Time': row[6].strip() if len(row) > 6 else '',
                                'Q2_Time': row[10].strip() if len(row) > 10 else '',
                                'Q3_Time': row[13].strip() if len(row) > 13 else '',
                            })
    except Exception as e:
        print(f"   [ERROR] Ошибка парсинга {pdf_path}: {e}")
        return None

    return pd.DataFrame(data)


def save_qualifying_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет результаты квалификации в CSV"""
    if df is None or df.empty:
        print(f"   [ERROR] Нет данных для сохранения: {output_path}")
        return False

    df = df.replace(['', None, ' '], pd.NA)
    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   [OK] CSV сохранён: {output_path.name}")
    print(f"      Записей: {len(df)}")
    return True


def process_all_qualifying_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    if session_filter == 'qualifying':
        folders_to_check = ['qualifying']
    elif session_filter == 'sprint_qualifying':
        folders_to_check = ['sprint qualifying']
    else:
        folders_to_check = ['qualifying', 'sprint qualifying']

    print(f"\n{'=' * 60}")
    print(f"[SEARCH] ПОИСК ФАЙЛОВ КВАЛИФИКАЦИИ")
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

                csv_file = folder_path / "qualifying_classification.csv"

                pdf_files = list(folder_path.glob("*classification*.pdf"))
                if not pdf_files:
                    pdf_files = list(folder_path.glob("*qualifying*.pdf"))

                if not pdf_files:
                    print(f"   [WARN] Нет PDF файлов квалификации в папке")
                    continue

                for pdf_file in pdf_files:
                    print(f"   [FILE] Найден PDF: {pdf_file.name}")

                    df = parse_qualifying(pdf_file)

                    if df is not None and not df.empty:
                        if save_qualifying_csv(df, csv_file):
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
    parser = argparse.ArgumentParser(description='Парсинг квалификаций F1')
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
        process_all_qualifying_files(data_dir)
    else:
        process_all_qualifying_files(data_dir, year_filter=args.year, race_filter=args.race,
                                     session_filter=args.session)


if __name__ == "__main__":
    main()