#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import pdfplumber
import pandas as pd
from pathlib import Path
from collections import defaultdict
import re
import sys
import argparse


def make_unique_round_names(rounds_names):
    """Добавляет суффиксы к повторяющимся названиям этапов"""
    counts = defaultdict(int)
    unique = []
    for name in rounds_names:
        counts[name] += 1
        if counts[name] > 1:
            unique.append(f"{name}_{counts[name]}")
        else:
            unique.append(name)
    return unique


def extract_round_names_from_text(page):
    """Извлекает строку с кодами этапов из текста страницы"""
    text = page.extract_text()
    if not text:
        return []
    lines = text.split('\n')
    for line in lines:
        # Ищем строку, начинающуюся с 'ENTRANT TOTAL'
        if line.strip().startswith('ENTRANT TOTAL'):
            parts = line.strip().split()
            # Первые два слова - 'ENTRANT' и 'TOTAL', остальное - коды этапов
            if len(parts) > 2:
                return parts[2:]  # начиная с AUS, CHN, ...
    return []


def parse_round_cell(cell_value):
    """
    Разбирает содержимое ячейки этапа.
    Возвращает кортеж (points, pos1, pos2)
    """
    if not cell_value or cell_value.strip() == '':
        return ('', '', '')
    lines = cell_value.split('\n')
    # Удаляем возможные пустые строки
    lines = [l.strip() for l in lines if l.strip()]

    points = ''
    pos1 = ''
    pos2 = ''

    if len(lines) == 1:
        # Только очки (маловероятно для этой таблицы, но обработаем)
        points = lines[0]
    elif len(lines) == 2:
        # Нет очков: первая строка - позиция1, вторая - позиция2
        pos1 = lines[0]
        pos2 = lines[1]
    elif len(lines) >= 3:
        points = lines[0]
        pos1 = lines[1]
        pos2 = lines[2]
    return (points, pos1, pos2)


def parse_constructors_championship(pdf_path: Path):
    """Парсит PDF и возвращает список конструкторов и названия этапов"""
    all_constructors = []
    rounds_names = []

    with pdfplumber.open(pdf_path) as pdf:
        # Берём первую страницу для извлечения заголовков
        first_page = pdf.pages[0]
        rounds_names = extract_round_names_from_text(first_page)

        # Если не удалось извлечь заголовки из текста, пробуем из таблицы
        if not rounds_names:
            tables = first_page.extract_tables()
            for table in tables:
                if table and len(table) > 0:
                    header_row = table[0]
                    # Ищем строку, где встречаются 'ENTRANT' и 'TOTAL'
                    for idx, cell in enumerate(header_row):
                        if cell and 'ENTRANT' in str(cell):
                            # Заголовки этапов идут после TOTAL
                            for j in range(idx + 2, len(header_row)):
                                if header_row[j] and str(header_row[j]).strip():
                                    rounds_names.append(str(header_row[j]).strip())
                            break
                    if rounds_names:
                        break

        # Делаем уникальные имена этапов
        if rounds_names:
            rounds_names = make_unique_round_names(rounds_names)
        else:
            # Если совсем не нашли, используем заглушки
            rounds_names = [f"Round_{i + 1}" for i in range(24)]  # Примерное количество

        # Теперь парсим таблицы со всех страниц
        for page in pdf.pages:
            tables = page.extract_tables()
            for table in tables:
                if not table or len(table) < 2:
                    continue

                # Пропускаем строку-заголовок, если она похожа на заголовок
                start_row = 0
                if table[0] and any('ENTRANT' in str(cell) for cell in table[0] if cell):
                    start_row = 1

                for row in table[start_row:]:
                    if not row or len(row) < 3:
                        continue

                    # Колонка Pos (первая)
                    pos = str(row[0]).strip() if row[0] else ''
                    if not pos.isdigit():
                        continue

                    # Колонка Constructor (вторая)
                    constructor = str(row[1]).strip() if row[1] else ''
                    constructor = constructor.replace('\n', ' ')
                    constructor = re.sub(r'\s+', ' ', constructor).strip()

                    # Колонка Total (третья)
                    total = str(row[2]).strip() if row[2] else ''
                    if not total.isdigit():
                        total = ''

                    # Данные по этапам (начиная с 4-й колонки)
                    rounds_data = []
                    for i in range(3, len(row)):
                        cell_value = str(row[i]).strip() if row[i] else ''
                        rounds_data.append(cell_value)

                    all_constructors.append({
                        'Pos': pos,
                        'Constructor': constructor,
                        'Total': total,
                        'RoundsData': rounds_data
                    })

    return all_constructors, rounds_names


def create_dataframe(all_constructors, rounds_names):
    """Создаёт DataFrame с колонками Pos, Constructor, Total и для каждого этапа Points, Pos1, Pos2"""
    if not all_constructors:
        return None

    rows = []
    for cons in all_constructors:
        row = {
            'Pos': cons['Pos'],
            'Constructor': cons['Constructor'],
            'Total': cons['Total']
        }

        # Разбираем данные по этапам
        for idx, round_name in enumerate(rounds_names):
            if idx < len(cons['RoundsData']):
                points, pos1, pos2 = parse_round_cell(cons['RoundsData'][idx])
            else:
                points, pos1, pos2 = '', '', ''

            row[f'{round_name}_Points'] = points
            row[f'{round_name}_Pos1'] = pos1
            row[f'{round_name}_Pos2'] = pos2

        rows.append(row)

    return pd.DataFrame(rows)


def save_csv(df: pd.DataFrame, output_path: Path):
    """Сохраняет DataFrame в CSV"""
    if df is None or df.empty:
        return False
    df.to_csv(output_path, index=False, encoding='utf-8-sig')
    return True


def process_all_constructors_championship_files(data_dir: Path, year_filter=None, race_filter=None, session_filter=None):
    """Обрабатывает файлы чемпионата конструкторов с фильтрацией"""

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

                pdf_files = list(folder_path.glob("*constructorschampionship*.pdf"))
                if not pdf_files:
                    pdf_files = list(folder_path.glob("*constructorchampionship*.pdf"))
                if not pdf_files:
                    continue

                csv_file = folder_path / "constructors_championship.csv"
                if csv_file.exists() and csv_file.stat().st_size > 0:
                    print(f"   SKIP: CSV already exists: {csv_file.name}")
                    skipped += 1
                    continue

                print(f"\n[PROCESS] {year_dir.name}/{gp_dir.name}/{folder}")
                pdf_path = pdf_files[0]
                try:
                    constructors, rounds = parse_constructors_championship(pdf_path)
                    if constructors and rounds:
                        df = create_dataframe(constructors, rounds)
                        if save_csv(df, csv_file):
                            processed += 1
                            print(f"   OK -> {csv_file.name} ({len(constructors)} constructors, {len(rounds)} rounds)")
                        else:
                            errors += 1
                    else:
                        print(f"   ERROR: could not parse data from PDF")
                        errors += 1
                except Exception as e:
                    print(f"   ERROR: {e}")
                    import traceback
                    traceback.print_exc()
                    errors += 1

    print(f"\n{'=' * 60}")
    print(f"Processed: {processed}, Skipped: {skipped}, Errors: {errors}")
    print(f"{'=' * 60}")


def main():
    parser = argparse.ArgumentParser(description='Парсинг чемпионата конструкторов F1')
    parser.add_argument('--year', help='Год (например 2025)')
    parser.add_argument('--race', help='Имя папки этапа (например "24. Абу-Даби (Яс Марина)")')
    parser.add_argument('--session', help='Тип сессии (race/sprint/qualifying/sprint_qualifying)')
    parser.add_argument('--all', action='store_true', help='Обработать все данные')
    args = parser.parse_args()

    script_dir = Path(__file__).parent
    data_dir = script_dir.parent / "data"

    if not data_dir.exists():
        print(f"ERROR: Data folder not found: {data_dir}")
        sys.exit(1)

    print(f"Data folder: {data_dir}")

    if args.all or (not args.year and not args.race and not args.session):
        process_all_constructors_championship_files(data_dir)
    else:
        process_all_constructors_championship_files(data_dir,
                                                   year_filter=args.year,
                                                   race_filter=args.race,
                                                   session_filter=args.session)


if __name__ == "__main__":
    main()