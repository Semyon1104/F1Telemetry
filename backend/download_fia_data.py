#!/usr/bin/env python3
# -*- coding: utf-8 -*-

import requests
import time
import sys
from pathlib import Path
from bs4 import BeautifulSoup
import argparse

BASE_URL = "https://www.fia.com"
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
}

# ПОЛНЫЙ СПИСОК ГРАН-ПРИ 2026
GRAND_PRIX_2026 = [
    "australian", "chinese", "japanese", "bahrain", "saudi-arabian",
    "miami", "emilia-romagna", "monaco", "spanish", "canadian",
    "austrian", "british", "belgian", "hungarian", "dutch",
    "italian", "azerbaijan", "singapore", "united-states", "mexico-city",
    "brasilian", "las-vegas", "qatar", "abu-dhabi"
]

# Нужные разделы и соответствующие папки
TARGET_SECTIONS = {
    "RACE": "race",
    "QUALIFYING": "qualifying",
    "SPRINT": "sprint",
    "SPRINT QUALIFYING": "sprint_qualifying"
}


def download_file(url, filepath):
    """Скачивает файл"""
    try:
        filename = url.split('/')[-1]
        print(f"      📥 {filename}")
        response = requests.get(url, headers=HEADERS, timeout=60)
        response.raise_for_status()

        filepath.parent.mkdir(parents=True, exist_ok=True)

        with open(filepath, 'wb') as f:
            f.write(response.content)

        return True
    except Exception as e:
        print(f"      ❌ Ошибка: {e}")
        return False


def download_gp_data(gp_name, base_dir, year="2026"):
    """Скачивает все PDF из разделов RACE, QUALIFYING, SPRINT для Гран-при"""
    print(f"\n{'=' * 70}")
    print(f"📌 {gp_name.upper()}")
    print('=' * 70)

    gp_dir = base_dir / year

    # 1. Получаем основную страницу Гран-при
    page_url = f"{BASE_URL}/championship/events/fia-formula-one-world-championship/season-{year}/{gp_name}-grand-prix"
    print(f"   🔍 Проверка: {page_url}")

    try:
        response = requests.get(page_url, headers=HEADERS, timeout=30)
        if response.status_code != 200:
            print(f"   ❌ Страница недоступна (статус: {response.status_code})")
            return 0

        soup = BeautifulSoup(response.content, 'html.parser')

        # 2. Ищем ссылку на страницу с документами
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

        # 3. Загружаем страницу с документами
        docs_response = requests.get(timing_url, headers=HEADERS, timeout=30)
        if docs_response.status_code != 200:
            print(f"   ❌ Не удалось загрузить документы")
            return 0

        docs_soup = BeautifulSoup(docs_response.content, 'html.parser')

        # 4. Проходим по элементам и ищем заголовки разделов
        sections = {section: [] for section in TARGET_SECTIONS.keys()}
        current_section = None

        for element in docs_soup.find_all(['h2', 'h3', 'a']):
            # Проверяем заголовки
            if element.name in ['h2', 'h3']:
                text = element.get_text(strip=True).upper()
                # Ищем среди целевых разделов
                found = False
                for section_name in TARGET_SECTIONS.keys():
                    if section_name in text:
                        current_section = section_name
                        found = True
                        print(f"   📁 Найден раздел: {section_name}")
                        break
                if not found:
                    # Если это другой раздел (PRACTICE, MEDIA и т.д.) - сбрасываем
                    if any(s in text for s in ["PRACTICE", "MEDIA", "PRESS", "COMMUNICATIONS"]):
                        current_section = None

            # Ищем ссылки на PDF
            if element.name == 'a' and element.get('href', '').endswith('.pdf'):
                if current_section and current_section in sections:
                    href = element.get('href')
                    full_url = href if href.startswith('http') else f"{BASE_URL}{href}"
                    text = element.get_text(strip=True)

                    sections[current_section].append({
                        'url': full_url,
                        'text': text,
                        'filename': href.split('/')[-1]
                    })

        # 5. Скачиваем файлы по разделам
        total_downloaded = 0

        for section_name, pdfs in sections.items():
            if not pdfs:
                continue

            folder_name = TARGET_SECTIONS[section_name]
            section_dir = gp_dir / folder_name
            section_dir.mkdir(parents=True, exist_ok=True)

            print(f"\n   📁 {folder_name}/ ({len(pdfs)} файлов)")

            for pdf in pdfs:
                filename = f"{gp_name}_{folder_name}_{pdf['filename']}"
                filepath = section_dir / filename

                if download_file(pdf['url'], filepath):
                    total_downloaded += 1
                    time.sleep(0.3)

        print(f"\n   ✅ Всего скачано: {total_downloaded} файлов")
        return total_downloaded

    except Exception as e:
        print(f"   ❌ Ошибка: {e}")
        return 0


def main():
    parser = argparse.ArgumentParser(description='Скачивание структурированных данных F1')
    parser.add_argument('--year', default='2026', help='Сезон (год)')
    parser.add_argument('--gp', help='Конкретный Гран-при (опционально)')
    parser.add_argument('--all', action='store_true', help='Скачать все Гран-при сезона')
    args = parser.parse_args()

    # Выбираем список Гран-при
    if args.gp:
        GRAND_PRIX = [args.gp]
    elif args.all:
        GRAND_PRIX = GRAND_PRIX_2026
    else:
        GRAND_PRIX = GRAND_PRIX_2026[:3]
        print("⚠️  Для теста скачиваются только первые 3 Гран-при.")
        print("   Чтобы скачать все, используйте флаг --all\n")

    # Базовая директория
    base_dir = Path(__file__).parent / "data"
    base_dir.mkdir(parents=True, exist_ok=True)

    print(f"\n{'=' * 70}")
    print(f"🚀 НАЧАЛО СКАЧИВАНИЯ ДАННЫХ F1 {args.year}")
    print(f"{'=' * 70}")
    print(f"📁 Путь сохранения: {base_dir}")
    print(f"📋 Гран-при: {len(GRAND_PRIX)}")
    print(f"{'=' * 70}\n")

    total_files = 0

    for gp in GRAND_PRIX:
        downloaded = download_gp_data(gp, base_dir, args.year)
        total_files += downloaded
        time.sleep(1)

    print(f"\n{'=' * 70}")
    print("📊 ИТОГИ:")
    print(f"{'=' * 70}")
    print(f"✅ Всего скачано: {total_files} файлов")

    # Показываем структуру
    print("\n📁 Структура папок:")
    for year_dir in base_dir.iterdir():
        if year_dir.is_dir():
            print(f"   📁 {year_dir.name}/")
            for folder in ['race', 'qualifying', 'sprint', 'sprint_qualifying']:
                section_dir = year_dir / folder
                if section_dir.exists():
                    files = list(section_dir.glob("*.pdf"))
                    if files:
                        print(f"      📁 {folder}/ ({len(files)} файлов)")
                        for f in files[:3]:
                            print(f"         📄 {f.name}")
                        if len(files) > 3:
                            print(f"         ... и еще {len(files) - 3} файлов")

    print(f"\n{'=' * 70}")
    print("✅ ГОТОВО!")
    print(f"{'=' * 70}")


if __name__ == "__main__":
    main()