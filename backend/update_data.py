#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import requests
import time
import sys
import os
from pathlib import Path
from bs4 import BeautifulSoup
import argparse
import subprocess

# Устанавливаем UTF-8 для вывода в консоль
if sys.platform == 'win32':
    sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    sys.stderr.reconfigure(encoding='utf-8', errors='replace')

BASE_URL = "https://www.fia.com"
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
}

# Путь к папке с парсерами
PARSER_DIR = Path(__file__).parent / "fia_parser"


def run_parser(parser_name: str, year: str, gp_name: str):
    """Запускает парсер для конкретного Гран-при"""
    parser_script = PARSER_DIR / parser_name

    if not parser_script.exists():
        print(f"   ⚠️ Парсер не найден: {parser_script}")
        return False

    try:
        print(f"   📊 Запуск парсера {parser_name} для {year}/{gp_name}...")
        print(f"   📁 Путь к парсеру: {parser_script}")

        # Полный путь к папке с данными
        data_check = Path(__file__).parent / "data" / year / gp_name
        print(f"   📁 Ожидаемая папка с PDF: {data_check}")
        print(f"   📄 Файл lap_analysis.pdf существует? {(data_check / 'lap_analysis.pdf').exists()}")
        print(
            f"   📄 Файл qualifying_classification.pdf существует? {(data_check / 'qualifying_classification.pdf').exists()}")

        # Запускаем парсер с параметрами года и этапа
        # Важно: запускаем в той же директории, где лежит парсер
        result = subprocess.run(
            [sys.executable, str(parser_script), "--year", year, "--gp", gp_name],
            cwd=str(PARSER_DIR),  # Указываем рабочую директорию
            capture_output=True,
            text=True,
            timeout=120  # Увеличиваем таймаут до 2 минут
        )

        # Выводим stdout и stderr для отладки
        print(f"   📤 Код возврата: {result.returncode}")

        if result.stdout:
            print(f"   📤 Вывод парсера:")
            for line in result.stdout.split('\n'):
                if line.strip():
                    print(f"      {line}")

        if result.stderr:
            print(f"   ⚠️ Ошибки парсера:")
            for line in result.stderr.split('\n'):
                if line.strip():
                    print(f"      {line}")

        if result.returncode == 0:
            print(f"   ✅ Парсер {parser_name} завершен успешно")
            return True
        else:
            print(f"   ⚠️ Парсер {parser_name} завершился с ошибкой (код {result.returncode})")
            return False

    except subprocess.TimeoutExpired:
        print(f"   ❌ Таймаут при запуске парсера {parser_name}")
        return False
    except Exception as e:
        print(f"   ❌ Ошибка при запуске парсера {parser_name}: {e}")
        return False


def download_file(url, filepath):
    """Скачивает файл"""
    try:
        print(f"   📥 Загрузка: {url.split('/')[-1]}")
        response = requests.get(url, headers=HEADERS, timeout=60)
        response.raise_for_status()

        filepath.parent.mkdir(parents=True, exist_ok=True)

        with open(filepath, 'wb') as f:
            f.write(response.content)

        print(f"   ✅ Сохранён: {filepath}")
        return True, str(filepath)
    except Exception as e:
        print(f"   ❌ Ошибка: {e}")
        return False, str(e)


def download_gp_data(gp_name, data_dir, year="2026"):
    """Скачивает данные для конкретного Гран-при"""
    print(f"\n{'=' * 50}")
    print(f"Обработка: {gp_name} ({year})")
    print('=' * 50)

    gp_dir = data_dir / year / gp_name
    downloaded = []
    errors = []

    page_url = f"{BASE_URL}/championship/events/fia-formula-one-world-championship/season-{year}/{gp_name}-grand-prix"
    print(f"   🔍 Проверка: {page_url}")

    try:
        response = requests.get(page_url, headers=HEADERS, timeout=30)
        if response.status_code != 200:
            print(f"   ❌ Страница недоступна (статус: {response.status_code})")
            return [], [f"{gp_name}: страница недоступна"]

        soup = BeautifulSoup(response.content, 'html.parser')

        # Ищем ссылку на страницу с документами
        timing_url = None
        for link in soup.find_all('a', href=True):
            href = link.get('href', '')
            text = link.get_text(strip=True).lower()
            if 'event timing information' in text or 'eventtiming' in href.lower():
                timing_url = href if href.startswith('http') else f"{BASE_URL}{href}"
                print(f"   ✅ Найдена страница с документами")
                break

        if not timing_url:
            timing_url = f"{page_url}/eventtiming-information"
            print(f"   🔍 Пробуем: {timing_url}")

        docs_response = requests.get(timing_url, headers=HEADERS, timeout=30)
        if docs_response.status_code != 200:
            print(f"   ❌ Не удалось загрузить документы")
            return [], [f"{gp_name}: не удалось загрузить документы"]

        docs_soup = BeautifulSoup(docs_response.content, 'html.parser')

        # Собираем ссылки на PDF
        pdf_links = []
        for link in docs_soup.find_all('a', href=True):
            href = link.get('href', '')
            if href.endswith('.pdf'):
                full_url = href if href.startswith('http') else f"{BASE_URL}{href}"
                pdf_links.append({
                    'url': full_url,
                    'text': link.get_text(strip=True),
                    'href': href
                })

        if not pdf_links:
            print("   ⚠️ PDF не найдены")
            return [], [f"{gp_name}: PDF не найдены"]

        # Скачиваем квалификацию
        qualifying_found = False
        for pdf in pdf_links:
            if 'qualifying' in pdf['text'].lower() or 'qualifyingsession' in pdf['url']:
                success, result = download_file(pdf['url'], gp_dir / 'qualifying_classification.pdf')
                if success:
                    downloaded.append(f"{gp_name}/qualifying_classification.pdf")
                    qualifying_found = True
                else:
                    errors.append(f"{gp_name}: квалификация - {result}")
                break

        if not qualifying_found:
            print("   ⚠️ Квалификация не найдена")
            errors.append(f"{gp_name}: квалификация не найдена")

        # Скачиваем покруговку
        lap_analysis_found = False
        for pdf in pdf_links:
            if 'lap analysis' in pdf['text'].lower() or 'racelapanalysis' in pdf['url']:
                success, result = download_file(pdf['url'], gp_dir / 'lap_analysis.pdf')
                if success:
                    downloaded.append(f"{gp_name}/lap_analysis.pdf")
                    lap_analysis_found = True
                else:
                    errors.append(f"{gp_name}: покруговка - {result}")
                break

        if not lap_analysis_found:
            print("   ⚠️ Покруговка не найдена")
            errors.append(f"{gp_name}: покруговка не найдена")

        # Запускаем парсеры после успешного скачивания
        print(f"\n   📊 Запуск парсеров...")

        if qualifying_found:
            print(f"   📊 Парсинг квалификации...")
            run_parser("qualifying_parser.py", year, gp_name)
        else:
            print(f"   ⚠️ Квалификация не скачана, парсинг пропущен")

        if lap_analysis_found:
            print(f"   📊 Парсинг покруговки...")
            run_parser("lap_parser.py", year, gp_name)
        else:
            print(f"   ⚠️ Покруговка не скачана, парсинг пропущен")

        time.sleep(1)

    except Exception as e:
        print(f"   ❌ Критическая ошибка: {e}")
        errors.append(f"{gp_name}: {str(e)}")

    return downloaded, errors


def main():
    parser = argparse.ArgumentParser(description='Скачивание данных с FIA')
    parser.add_argument('--year', default='2026', help='Сезон (год)')
    parser.add_argument('--gp', help='Конкретный Гран-при (опционально)')
    parser.add_argument('--all', action='store_true', help='Скачать все Гран-при сезона')
    args = parser.parse_args()

    # ПОЛНЫЙ СПИСОК ГРАН-ПРИ 2026
    GRAND_PRIX_2026 = [
        "australian", "chinese", "japanese", "bahrain", "saudi-arabian",
        "miami", "emilia-romagna", "monaco", "spanish", "canadian",
        "austrian", "british", "belgian", "hungarian", "dutch",
        "italian", "azerbaijan", "singapore", "united-states", "mexico-city",
        "brasilian", "las-vegas", "qatar", "abu-dhabi"
    ]

    # Выбираем список Гран-при
    if args.gp:
        GRAND_PRIX = [args.gp]
    elif args.all:
        GRAND_PRIX = GRAND_PRIX_2026
    else:
        # По умолчанию - первые 3 для теста
        GRAND_PRIX = GRAND_PRIX_2026[:3]
        print("⚠️  Для теста скачиваются только первые 3 Гран-при.")
        print("   Чтобы скачать все, используйте флаг --all")
        print("   Пример: python update_data.py --all\n")

    # Путь к папке с данными
    data_dir = Path(__file__).parent / "data"

    print(f"\n{'=' * 60}")
    print(f"🚀 НАЧАЛО СКАЧИВАНИЯ ДАННЫХ F1 {args.year}")
    print(f"{'=' * 60}")
    print(f"📁 Путь сохранения: {data_dir}")
    print(f"📋 Гран-при к обработке: {len(GRAND_PRIX)}")
    print(f"📁 Путь к парсерам: {PARSER_DIR}")
    print(f"{'=' * 60}\n")

    all_downloaded = []
    all_errors = []

    for idx, gp in enumerate(GRAND_PRIX, 1):
        print(f"\n📌 Прогресс: {idx}/{len(GRAND_PRIX)}")
        downloaded, errors = download_gp_data(gp, data_dir, args.year)
        all_downloaded.extend(downloaded)
        all_errors.extend(errors)

    print(f"\n{'=' * 60}")
    print("📊 ИТОГИ:")
    print(f"{'=' * 60}")
    print(f"✅ Успешно скачано: {len(all_downloaded)} файлов")

    if all_downloaded:
        print("\n📁 Скачанные файлы:")
        for f in all_downloaded:
            print(f"   📄 {f}")

    if all_errors:
        print(f"\n❌ Ошибок: {len(all_errors)}")
        for e in all_errors:
            print(f"   ⚠️ {e}")

    print(f"\n{'=' * 60}")
    print("✅ ОБНОВЛЕНИЕ ЗАВЕРШЕНО")
    print(f"{'=' * 60}")

    if all_errors and not all_downloaded:
        sys.exit(1)
    else:
        sys.exit(0)


if __name__ == "__main__":
    main()