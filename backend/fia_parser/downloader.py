import requests
import time
from pathlib import Path
from bs4 import BeautifulSoup

BASE_URL = "https://www.fia.com"
HEADERS = {
    'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
}

GRAND_PRIX = ["australian", "chinese", "japanese"]


def download_file(url, filepath):
    """Скачивает файл"""
    try:
        print(f"   📥 Загрузка: {url.split('/')[-1]}")
        response = requests.get(url, headers=HEADERS, timeout=60)
        response.raise_for_status()
        with open(filepath, 'wb') as f:
            f.write(response.content)
        print(f"   ✅ Сохранён: {filepath.name}")
        return True
    except Exception as e:
        print(f"   ❌ Ошибка: {e}")
        return False


def download_all_pdfs(test_dir: Path):
    """Скачивает все PDF для всех Гран-при"""

    for gp_name in GRAND_PRIX:
        print(f"\n{'=' * 50}")
        print(f"Обработка: {gp_name}-grand-prix")
        print('=' * 50)

        gp_dir = test_dir / gp_name
        gp_dir.mkdir(parents=True, exist_ok=True)

        page_url = f"{BASE_URL}/championship/events/fia-formula-one-world-championship/season-2026/{gp_name}-grand-prix"
        print(f"   🔍 Проверка: {page_url}")

        try:
            response = requests.get(page_url, headers=HEADERS, timeout=30)
            if response.status_code != 200:
                print(f"   ❌ Страница недоступна (статус: {response.status_code})")
                continue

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
                continue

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
                continue

            # Скачиваем квалификацию
            for pdf in pdf_links:
                if 'qualifying' in pdf['text'].lower() or 'qualifyingsession' in pdf['url']:
                    download_file(pdf['url'], gp_dir / 'qualifying_classification.pdf')
                    break

            # Скачиваем покруговку
            for pdf in pdf_links:
                if 'lap analysis' in pdf['text'].lower() or 'racelapanalysis' in pdf['url']:
                    download_file(pdf['url'], gp_dir / 'lap_analysis.pdf')
                    break

            time.sleep(1)

        except Exception as e:
            print(f"   ❌ Ошибка: {e}")


if __name__ == "__main__":
    download_all_pdfs(Path('test'))