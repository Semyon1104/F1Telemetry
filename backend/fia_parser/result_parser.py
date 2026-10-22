#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
import sys
import argparse
import re


def fix_driver_column(df: pd.DataFrame) -> pd.DataFrame:
    """
    Для строк, где имя гонщика находится во второй колонке вместо третьей,
    переносит имя в третью колонку, а данные из первой во вторую.
    """
    if df is None or df.empty:
        return df

    # Создаём копию DataFrame
    df_fixed = df.copy()

    for idx, row in df_fixed.iterrows():
        # Проверяем, что во второй колонке (No) не число, а имя (содержит буквы)
        no_value = str(row['No']) if row['No'] is not None else ''
        driver_value = str(row['Driver']) if row['Driver'] is not None else ''

        # Если во второй колонке есть буквы (значит там имя), а в третьей колонке пусто или тоже имя
        if re.search(r'[A-Za-zА-Яа-я]', no_value) and (not driver_value or driver_value == '' or driver_value == 'nan'):
            # Переносим номер из первой колонки во вторую
            tmp_No = str(row['Pos']).strip() if row['Pos'] is not None else ''
            tmp_name = str(row['No']).strip() if row['No'] is not None else ''
            df_fixed.at[idx, 'No'] = tmp_No
            # Переносим имя из второй колонки в третью
            df_fixed.at[idx, 'Driver'] = tmp_name
            # Очищаем позицию (первую колонку)
            df_fixed.at[idx, 'Pos'] = ''
            # Очищаем остальные колонки кроме Time
            df_fixed.at[idx, 'Laps'] = ''
            df_fixed.at[idx, 'Gap'] = ''
            df_fixed.at[idx, 'Int'] = ''
            # PTS оставляем как есть или очищаем
            if 'Pts' in df_fixed.columns:
                df_fixed.at[idx, 'Pts'] = ''

    return df_fixed


def parse_race_result(pdf_path: Path):
    """Парсит PDF с результатами гонки"""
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
                                'Laps': str(row[6]).strip(),
                                'Time': str(row[7]).strip(),
                                'Gap': str(row[8]).strip() if len(row) > 10 and row[9] else '',
                                'Int': str(row[9]).strip() if len(row) > 10 and row[10] else '',
                                'Pts': str(row[13]).strip() if len(row) > 13 and row[13] is not None else '',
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


def process_all_race_results(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает все файлы с результатами гонок с фильтрацией"""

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

    print(f"\n{'=' * 60}")
    print(f"ПОИСК ФАЙЛОВ РЕЗУЛЬТАТОВ ГОНКИ")
    print(f"{'=' * 60}")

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

                pdf_files = []
                pdf_files.extend(folder_path.glob("*raceprovisionalclassification*.pdf"))
                pdf_files.extend(folder_path.glob("*sprintprovisionalclassification*.pdf"))

                for pdf in folder_path.glob("*.pdf"):
                    pdf_lower = pdf.name.lower()
                    if ('classification' in pdf_lower or 'result' in pdf_lower) and 'fastest' not in pdf_lower:
                        if pdf not in pdf_files:
                            pdf_files.append(pdf)

                if not pdf_files:
                    print(f"   [WARN] Нет файлов с результатами гонки")
                    continue

                csv_file = folder_path / "race_classification.csv"
                if csv_file.exists() and csv_file.stat().st_size > 0:
                    print(f"   [SKIP] CSV уже существует, пропускаем")
                    skipped += 1
                    continue

                best_pdf = None
                for pdf in pdf_files:
                    pdf_lower = pdf.name.lower()
                    if 'raceprovisionalclassification' in pdf_lower:
                        best_pdf = pdf
                        break
                    if 'sprintprovisionalclassification' in pdf_lower:
                        best_pdf = pdf
                        break
                if not best_pdf:
                    for pdf in pdf_files:
                        if 'provisionalclassification' in pdf.name.lower():
                            best_pdf = pdf
                            break
                if not best_pdf:
                    for pdf in pdf_files:
                        if 'classification' in pdf.name.lower():
                            best_pdf = pdf
                            break
                if not best_pdf and pdf_files:
                    best_pdf = pdf_files[0]

                if best_pdf:
                    print(f"   [FILE] Найден PDF: {best_pdf.name}")
                    df = parse_race_result(best_pdf)

                    if df is not None and not df.empty:
                        df = fix_driver_column(df)
                        if save_csv(df, csv_file):
                            processed += 1
                        else:
                            errors += 1
                    else:
                        print(f"   [WARN] Не удалось распарсить PDF")
                        errors += 1

    print(f"\n{'=' * 60}")
    print("ИТОГИ:")
    print(f"{'=' * 60}")
    print(f"Успешно обработано: {processed}")
    print(f"Пропущено (уже есть): {skipped}")
    print(f"Ошибок: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг результатов гонки F1')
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
        process_all_race_results(data_dir)
    else:
        process_all_race_results(data_dir,
                                 year_filter=args.year,
                                 race_filter=args.race,
                                 session_filter=args.session)


if __name__ == "__main__":
    main()