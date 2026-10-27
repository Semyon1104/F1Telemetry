#!/usr/bin/env python3
"""Download FIA event timing PDFs into backend/data/<year>/<race>/<session>."""

from __future__ import annotations

import argparse
import os
import re
import sys
import time
from dataclasses import dataclass
from datetime import datetime
from pathlib import Path
from urllib.parse import unquote, urljoin, urlparse, urlunparse

import requests
from bs4 import BeautifulSoup
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

BASE_URL = "https://www.fia.com"
EVENT_ROOT = "/events/fia-formula-one-world-championship"
DEFAULT_DATA_DIR = Path(__file__).resolve().parents[1] / "data"
HEADERS = {
    "User-Agent": (
        "Mozilla/5.0 (Windows NT 10.0; Win64; x64) "
        "AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36"
    )
}

SESSION_BY_TOKEN = {
    "r0": "race",
    "q0": "qualifying",
    "s0": "sprint",
    "sq0": "sprint_qualifying",
    "p1": "practice_1",
    "p2": "practice_2",
    "p3": "practice_3",
}
SESSION_DIRS = {
    "race": "race",
    "qualifying": "qualifying",
    "sprint": "sprint",
    "sprint_qualifying": "sprint qualifying",
    "practice_1": "practice_1",
    "practice_2": "practice_2",
    "practice_3": "practice_3",
}
SESSION_ORDER = {session: index for index, session in enumerate(SESSION_DIRS)}
TIMING_PDF_RE = re.compile(
    r"(?P<year>\d{4})_(?P<round>\d+)_(?P<country>[a-z]{3})_f1_"
    r"(?P<token>r0|q0|s0|sq0|p[1-3])_timing_",
    re.IGNORECASE,
)
EVENT_YEAR_RE = re.compile(r"/season-(\d{4})/", re.IGNORECASE)
MEDIA_KIT_RE = re.compile(
    r"Media Kit\s*-\s*\d{4}\s+(.+?)(?:\s+TIMING INFORMATION|\s*$)",
    re.IGNORECASE,
)

RACE_ALIASES = {
    "australian-grand-prix": (
        "australia", "albert park", "melbourne", "австралия", "альберт парк", "мельбурн",
    ),
    "chinese-grand-prix": ("china", "shanghai", "китай", "шанхай"),
    "grand-prix-china": ("china", "shanghai", "китай", "шанхай"),
    "japanese-grand-prix": ("japan", "suzuka", "япония", "судзука"),
    "bahrain-grand-prix": ("bahrain", "sakhir", "бахрейн", "сахир"),
    "saudi-arabian-grand-prix": (
        "saudi", "jeddah", "саудовская аравия", "джидда",
    ),
    "miami-grand-prix": ("miami", "майами"),
    "canadian-grand-prix": ("canada", "montreal", "канада", "монреаль"),
    "monaco-grand-prix": ("monaco", "монако"),
    "barcelona-catalunya-grand-prix": (
        "barcelona", "spain", "catalunya", "барселона", "испания",
    ),
    "spanish-grand-prix": ("barcelona", "spain", "catalunya", "барселона", "испания"),
    "austrian-grand-prix": ("austria", "spielberg", "австрия", "шпильберг"),
    "british-grand-prix": (
        "great britain", "silverstone", "великобритания", "сильверстоун",
    ),
    "belgian-grand-prix": ("belgium", "spa", "бельгия", "спа"),
    "hungarian-grand-prix": ("hungary", "hungaroring", "венгрия", "хунгароринг"),
    "dutch-grand-prix": ("netherlands", "zandvoort", "нидерланды", "зандворт"),
    "italian-grand-prix": ("monza", "italy", "монца", "италия"),
    "azerbaijan-grand-prix": ("azerbaijan", "baku", "азербайджан", "баку"),
    "singapore-grand-prix": ("singapore", "marina bay", "сингапур", "марина бей"),
    "united-states-grand-prix": ("austin", "cota", "остин"),
    "mexico-city-grand-prix": ("mexico", "мексика"),
    "brazil-grand-prix": ("brazil", "interlagos", "sao paulo", "бразилия", "интерлагос"),
    "las-vegas-grand-prix": ("las vegas", "vegas", "лас вегас", "вегас"),
    "qatar-grand-prix": ("qatar", "lusail", "катар", "лусаил"),
    "abu-dhabi-grand-prix": ("abu dhabi", "yas marina", "абу даби", "яс марина"),
}


@dataclass(frozen=True)
class EventRef:
    url: str
    year: int | None
    slug: str


@dataclass(frozen=True)
class TimingPdf:
    url: str
    filename: str
    session: str
    year: int
    round: int


def parse_event_ref(value: str, year: int | None) -> EventRef:
    raw = value.strip()
    if not raw:
        raise ValueError("Event URL or slug is empty")

    if raw.startswith(("http://", "https://")):
        parsed = urlparse(raw)
        if parsed.netloc != "fia.com" and not parsed.netloc.endswith(".fia.com"):
            raise ValueError("Only fia.com URLs are supported")
        path = parsed.path.rstrip("/")
        for suffix in ("event-timing", "eventtiming-information"):
            marker = f"/{suffix}"
            if path.endswith(marker):
                base_path = path[: -len(marker)]
                break
        else:
            base_path = path
            path = f"{path}/eventtiming-information"
        url = urlunparse((parsed.scheme or "https", parsed.netloc, path, "", "", ""))
        year_match = EVENT_YEAR_RE.search(path)
        resolved_year = int(year_match.group(1)) if year_match else year
        slug = base_path.rsplit("/", 1)[-1]
        return EventRef(url=url, year=resolved_year, slug=slug)

    slug = raw.strip("/").rsplit("/", 1)[-1]
    resolved_year = year or datetime.now().year
    url = f"{BASE_URL}{EVENT_ROOT}/season-{resolved_year}/{slug}/eventtiming-information"
    return EventRef(url=url, year=resolved_year, slug=slug)


def create_http_session() -> requests.Session:
    session = requests.Session()
    retry = Retry(
        total=4,
        connect=4,
        read=4,
        backoff_factor=1,
        status_forcelist=(429, 500, 502, 503, 504),
        allowed_methods=("GET",),
    )
    session.mount("https://", HTTPAdapter(max_retries=retry))
    session.headers.update(HEADERS)
    return session


def fetch_page(session: requests.Session, url: str, timeout: float) -> bytes:
    response = session.get(url, timeout=timeout)
    response.raise_for_status()
    return response.content


def resolve_event_slugs(race_folder: str) -> list[str]:
    """Return FIA event slugs ordered by how well they match a race folder."""
    normalized_folder = _normalize_name(race_folder)
    scores: dict[str, int] = {}
    for slug, aliases in RACE_ALIASES.items():
        normalized_slug = _normalize_name(slug)
        score = sum(
            len(normalized_alias)
            for alias in aliases
            if (normalized_alias := _normalize_name(alias)) in normalized_folder
        )
        if normalized_slug and normalized_slug in normalized_folder:
            score += len(normalized_slug)
        if score:
            scores[slug] = score
    if not scores:
        raise ValueError(
            f"Could not match race folder '{race_folder}' to an FIA event. "
            "Rename the folder using the Grand Prix or circuit name."
        )
    return [
        slug
        for slug, _score in sorted(scores.items(), key=lambda item: (-item[1], item[0]))
    ]


def resolve_event_timing_url(
    session: requests.Session,
    year: int,
    race_folder: str,
    timeout: float,
) -> str:
    """Find the FIA event-timing page for this season."""
    for slug in resolve_event_slugs(race_folder):
        # The canonical timing URL is served from /events/. The legacy
        # /championship/events/ landing page currently answers 403 for some
        # events, so it must not be the first request.
        for suffix in ("eventtiming-information", "event-timing"):
            direct_url = f"{BASE_URL}{EVENT_ROOT}/season-{year}/{slug}/{suffix}"
            try:
                fetch_page(session, direct_url, timeout)
            except requests.HTTPError as error:
                status = error.response.status_code if error.response is not None else None
                if status in {403, 404, 410}:
                    continue
                raise
            return direct_url

        event_page = (
            f"{BASE_URL}/championship/events/fia-formula-one-world-championship/"
            f"season-{year}/{slug}"
        )
        try:
            html = fetch_page(session, event_page, timeout)
        except requests.HTTPError as error:
            status = error.response.status_code if error.response is not None else None
            if status in {403, 404, 410}:
                continue
            raise

        soup = BeautifulSoup(html, "html.parser")
        for anchor in soup.find_all("a", href=True):
            href = anchor["href"].strip()
            text = anchor.get_text(" ", strip=True).lower()
            lowered_href = href.lower()
            if (
                ("event" in text and "timing" in text)
                or "eventtiming-information" in lowered_href
                or "/event-timing" in lowered_href
            ):
                return urljoin(BASE_URL, href)

    raise ValueError(
        f"Could not find the FIA timing page for '{race_folder}' in season {year}."
    )


def download_session_pdfs(
    year: int,
    race_folder: str,
    session: str,
    data_dir: Path = DEFAULT_DATA_DIR,
    timeout: float = 90,
    overwrite: bool = False,
) -> dict[str, object]:
    """Download all currently published FIA PDFs for one session."""
    if session not in SESSION_DIRS:
        raise ValueError(f"Unknown session: {session}")
    if not data_dir.is_dir():
        raise ValueError(f"Data directory does not exist: {data_dir}")

    year_dir = data_dir / str(year)
    year_dir.mkdir(parents=True, exist_ok=True)
    http = create_http_session()
    event_url = resolve_event_timing_url(http, year, race_folder, timeout)
    html = fetch_page(http, event_url, timeout)
    documents = [item for item in extract_timing_pdfs(html, event_url) if item.session == session]
    if not documents:
        raise ValueError(
            f"FIA has not published any PDFs for session '{session}' yet: {event_url}"
        )

    event_name = extract_event_name(html, race_folder)
    race_dir = resolve_race_dir(
        year_dir,
        race_folder,
        event_name,
        documents[0].round,
        race_folder,
    )
    downloaded: list[str] = []
    skipped: list[str] = []
    failed: list[dict[str, str]] = []
    for document in documents:
        target = race_dir / SESSION_DIRS[document.session] / document.filename
        relative_target = str(target.relative_to(data_dir))
        try:
            result = download_pdf(
                http,
                document,
                target,
                event_url,
                timeout,
                overwrite,
            )
        except Exception as error:
            failed.append({"file": relative_target, "error": str(error)})
            continue
        if result == "downloaded":
            downloaded.append(relative_target)
        else:
            skipped.append(relative_target)

    return {
        "event_url": event_url,
        "race_dir": str(race_dir),
        "session": session,
        "downloaded": downloaded,
        "skipped": skipped,
        "failed": failed,
    }


def extract_event_name(html: bytes, slug: str) -> str:
    soup = BeautifulSoup(html, "html.parser")
    description = soup.find("meta", attrs={"name": "description"})
    if description:
        match = MEDIA_KIT_RE.search(description.get("content", ""))
        if match:
            return " ".join(match.group(1).split())
    return " ".join(part.capitalize() for part in slug.replace("-", " ").split())


def extract_timing_pdfs(html: bytes, page_url: str) -> list[TimingPdf]:
    soup = BeautifulSoup(html, "html.parser")
    documents: dict[str, TimingPdf] = {}
    for anchor in soup.find_all("a", href=True):
        href = anchor["href"].strip()
        if ".pdf" not in href.lower():
            continue
        file_url = urljoin(page_url, href)
        filename = unquote(Path(urlparse(file_url).path).name)
        match = TIMING_PDF_RE.search(filename)
        if not match:
            continue
        token = match.group("token").lower()
        documents.setdefault(
            file_url,
            TimingPdf(
                url=file_url,
                filename=filename,
                session=SESSION_BY_TOKEN[token],
                year=int(match.group("year")),
                round=int(match.group("round")),
            ),
        )
    return sorted(
        documents.values(),
        key=lambda item: (SESSION_ORDER[item.session], item.filename.lower()),
    )


def _normalize_name(value: str) -> str:
    return " ".join(re.sub(r"[^0-9a-z\u0400-\u04ff]+", " ", value.lower()).split())


def sanitize_folder_name(value: str) -> str:
    cleaned = re.sub(r'[<>:"/\\|?*]+', " ", value)
    return " ".join(cleaned.split()).rstrip(".")


def resolve_race_dir(
    year_dir: Path,
    slug: str,
    event_name: str,
    round_number: int,
    requested_folder: str | None,
) -> Path:
    folders = sorted(
        (entry for entry in year_dir.iterdir() if entry.is_dir()),
        key=lambda entry: entry.name,
    )
    if requested_folder:
        requested = Path(requested_folder)
        if requested.is_dir():
            return requested
        exact = [folder for folder in folders if folder.name.lower() == requested_folder.lower()]
        partial = [folder for folder in folders if requested_folder.lower() in folder.name.lower()]
        matches = exact or partial
        if len(matches) == 1:
            return matches[0]
        if len(matches) > 1:
            choices = ", ".join(folder.name for folder in matches)
            raise ValueError(f"Race folder is ambiguous: {choices}")
        return year_dir / sanitize_folder_name(requested_folder)

    terms = list(RACE_ALIASES.get(slug, ()))
    if not terms:
        terms = [word for word in slug.split("-") if word not in {"grand", "prix", "gp"}]
    normalized_terms = [_normalize_name(term) for term in terms if _normalize_name(term)]
    scored: list[tuple[int, Path]] = []
    for folder in folders:
        normalized_folder = _normalize_name(folder.name)
        score = sum(len(term) for term in normalized_terms if term in normalized_folder)
        if score:
            scored.append((score, folder))
    if scored:
        best_score = max(score for score, _ in scored)
        best = [folder for score, folder in scored if score == best_score]
        if len(best) == 1:
            return best[0]
        choices = ", ".join(folder.name for folder in best)
        raise ValueError(
            f"Could not choose race folder automatically ({choices}). "
            "Pass --race-folder explicitly."
        )

    return year_dir / sanitize_folder_name(f"{round_number}. {event_name}")


def download_pdf(
    session: requests.Session,
    document: TimingPdf,
    target: Path,
    referer: str,
    timeout: float,
    overwrite: bool,
) -> str:
    if target.is_file() and target.stat().st_size > 0 and not overwrite:
        return "skipped"

    target.parent.mkdir(parents=True, exist_ok=True)
    temporary = target.with_name(f"{target.name}.part")
    try:
        with session.get(
            document.url,
            timeout=timeout,
            stream=True,
            headers={"Referer": referer},
        ) as response:
            response.raise_for_status()
            first_chunk = b""
            with temporary.open("wb") as output:
                for chunk in response.iter_content(chunk_size=128 * 1024):
                    if not chunk:
                        continue
                    if not first_chunk:
                        first_chunk = chunk[:8]
                    output.write(chunk)
        if not first_chunk.lstrip().startswith(b"%PDF"):
            raise ValueError("server did not return a PDF file")
        os.replace(temporary, target)
        return "downloaded"
    finally:
        if temporary.exists():
            temporary.unlink()


def build_argument_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        description="Download all FIA timing PDFs for one Formula 1 event.",
    )
    parser.add_argument("event", help="FIA event-timing URL or event slug")
    parser.add_argument("--year", type=int, help="Season year for a slug-only input")
    parser.add_argument(
        "--data-dir",
        type=Path,
        default=DEFAULT_DATA_DIR,
        help=f"Data root (default: {DEFAULT_DATA_DIR})",
    )
    parser.add_argument("--race-folder", help="Existing race folder name or a new folder name")
    parser.add_argument(
        "--sessions",
        help="Comma-separated sessions, e.g. race,qualifying,practice_1",
    )
    parser.add_argument("--dry-run", action="store_true", help="Show the download plan only")
    parser.add_argument("--overwrite", action="store_true", help="Replace existing PDFs")
    parser.add_argument("--html-file", type=Path, help="Use a saved event-timing HTML page")
    parser.add_argument("--timeout", type=float, default=90, help="HTTP timeout in seconds")
    parser.add_argument("--delay", type=float, default=0.2, help="Delay between downloads")
    return parser


def main(argv: list[str] | None = None) -> int:
    args = build_argument_parser().parse_args(argv)
    try:
        event = parse_event_ref(args.event, args.year)
        http = create_http_session()
        html = (
            args.html_file.read_bytes()
            if args.html_file
            else fetch_page(http, event.url, args.timeout)
        )
        documents = extract_timing_pdfs(html, event.url)
        if not documents:
            raise ValueError(
                "No FIA timing PDFs found. Check the URL and whether documents are published."
            )

        year = args.year or event.year or documents[0].year
        if not args.data_dir.is_dir():
            raise ValueError(f"Data directory does not exist: {args.data_dir}")
        year_dir = args.data_dir / str(year)
        year_dir.mkdir(parents=True, exist_ok=True)

        event_name = extract_event_name(html, event.slug)
        round_number = documents[0].round
        race_dir = resolve_race_dir(
            year_dir,
            event.slug,
            event_name,
            round_number,
            args.race_folder,
        )
        selected_sessions = (
            {item.strip() for item in args.sessions.split(",") if item.strip()}
            if args.sessions
            else set(SESSION_DIRS)
        )
        unknown_sessions = selected_sessions.difference(SESSION_DIRS)
        if unknown_sessions:
            raise ValueError(f"Unknown sessions: {', '.join(sorted(unknown_sessions))}")
        documents = [item for item in documents if item.session in selected_sessions]

        print(f"Event: {year} {event_name}")
        print(f"Page:  {event.url}")
        print(f"Race:  {race_dir}")

        totals = {"downloaded": 0, "skipped": 0, "planned": 0, "failed": 0}
        for document in documents:
            target = race_dir / SESSION_DIRS[document.session] / document.filename
            exists = target.is_file() and target.stat().st_size > 0
            if args.dry_run:
                status = "exists" if exists and not args.overwrite else "download"
                print(f"[{document.session:16}] {status:8} {target.relative_to(args.data_dir)}")
                totals["planned"] += 1
                continue
            try:
                result = download_pdf(
                    http,
                    document,
                    target,
                    event.url,
                    args.timeout,
                    args.overwrite,
                )
                totals[result] += 1
                print(f"[{document.session:16}] {result:10} {target.relative_to(args.data_dir)}")
            except Exception as error:
                totals["failed"] += 1
                print(
                    f"[{document.session:16}] failed     {document.filename}: {error}",
                    file=sys.stderr,
                )
            if args.delay:
                time.sleep(args.delay)

        if args.dry_run:
            print(f"Dry run: {totals['planned']} PDFs selected")
        else:
            print(
                "Done: "
                f"{totals['downloaded']} downloaded, {totals['skipped']} skipped, "
                f"{totals['failed']} failed"
            )
        return 1 if totals["failed"] else 0
    except (OSError, ValueError, requests.RequestException) as error:
        print(f"Error: {error}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
