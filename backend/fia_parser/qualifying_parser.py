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
        print(f"   ❌ Ошибка парсинга {pdf_path}: {e}")
        return None

    return pd.DataFrame(data)


def save_qualifying_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет результаты квалификации в CSV"""
    if df is None or df.empty:
        print(f"   ❌ Нет данных для сохранения: {output_path}")
        return False

    df = df.replace(['', None, ' '], pd.NA)
    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    print(f"   ✅ CSV сохранён: {output_path.name}")
    print(f"      Записей: {len(df)}")
    return True


def process_all_qualifying_files(data_dir: Path):
    """Обрабатывает все файлы квалификации"""

    folders_to_check = ['qualifying', 'sprint qualifying']

    print(f"\n{'=' * 60}")
    print(f"🔍 ПОИСК ФАЙЛОВ КВАЛИФИКАЦИИ")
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
                csv_file = folder_path / "qualifying_classification.csv"
                if csv_file.exists() and csv_file.stat().st_size > 0:
                    print(f"   ⏭️ CSV уже существует, пропускаем: {csv_file.name}")
                    skipped += 1
                    continue

                # Ищем PDF с classification в имени
                pdf_files = list(folder_path.glob("*classification*.pdf"))
                if not pdf_files:
                    pdf_files = list(folder_path.glob("*qualifying*.pdf"))

                if not pdf_files:
                    print(f"   ⚠️ Нет PDF файлов квалификации в папке")
                    continue

                for pdf_file in pdf_files:
                    print(f"   📄 Найден PDF: {pdf_file.name}")

                    df = parse_qualifying(pdf_file)

                    if df is not None and not df.empty:
                        if save_qualifying_csv(df, csv_file):
                            processed += 1
                            break
                        else:
                            errors += 1
                    else:
                        print(f"   ⚠️ Не удалось распарсить PDF")
                        errors += 1

    print(f"\n{'=' * 60}")
    print("📊 ИТОГИ:")
    print(f"{'=' * 60}")
    print(f"✅ Успешно обработано: {processed}")
    print(f"⏭️ Пропущено (уже есть): {skipped}")
    print(f"❌ Ошибок: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг квалификаций F1')
    parser.add_argument('--all', action='store_true', help='Обработать все')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"❌ Папка с данными не найдена: {data_dir}")
        sys.exit(1)

    print(f"📁 Папка с данными: {data_dir}")
    process_all_qualifying_files(data_dir)


if __name__ == "__main__":
    main()