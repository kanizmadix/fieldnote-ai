"""Collect short, attributed extracts. No model or API keys needed."""

import html
import json
import re
import subprocess
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime
from email.utils import format_datetime, parsedate_to_datetime
from pathlib import Path
from urllib.parse import urlsplit

SITE = Path(__file__).resolve().parents[1] / "site"
HOME = "https://kanizmadix.github.io/fieldnote-ai/"
FEEDS = {
    "Anthropic": "https://www.anthropic.com/news",
    "OpenAI": "https://openai.com/news/rss.xml",
    "Google DeepMind": "https://deepmind.google/blog/rss.xml",
    "Hugging Face": "https://huggingface.co/blog/feed.xml",
    "AWS ML": "https://aws.amazon.com/blogs/machine-learning/feed/",
    "Databricks": "https://www.databricks.com/feed",
    "Google AI": "https://blog.google/technology/ai/rss/",
    "TechCrunch": "https://techcrunch.com/category/artificial-intelligence/feed/",
    "arXiv": "https://rss.arxiv.org/rss/cs.LG",
}
METRIC = re.compile(
    r"(?<![\w.])\d+(?:[.,]\d+)?(?:%|[x×]\b| (?:billion|million|hours|minutes|seconds|GPUs|parameters|tokens)\b)",
    re.IGNORECASE,
)


def fetch(url):
    return subprocess.check_output(
        [
            "curl",
            "-fsSL",
            "--proto",
            "=https",
            "--max-time",
            "15",
            "--retry",
            "1",
            "--max-filesize",
            "8000000",
            "-A",
            f"Fieldnote/1.0 (+{HOME})",
            url,
        ],
        timeout=40,
    ).decode()


def clean(text):
    return " ".join(html.unescape(re.sub("<[^>]*>", " ", text)).split())


def metadata(page):
    return dict(
        re.findall(r'<meta (?:name|property)="([^"]+)" content="([^"]*)"', page)
    )


def items(source, body):
    if source == "Anthropic":
        links = dict.fromkeys(re.findall(r'href="(/news/[a-z0-9-]+-[a-z0-9-]+)"', body))
        for path in list(links)[:4]:
            url = "https://www.anthropic.com" + path
            try:
                meta = metadata(fetch(url))
                yield (
                    url,
                    meta["og:title"].removesuffix(r" \ Anthropic"),
                    meta["description"],
                    datetime.fromisoformat(meta["article:published_time"]),
                )
            except (KeyError, ValueError, subprocess.SubprocessError):
                continue
        return
    if "<!ENTITY" in body:
        raise ValueError("Unexpected XML entities")
    for node in ET.fromstring(body).findall(".//item")[:100]:
        try:
            date = parsedate_to_datetime(node.findtext("pubDate") or "")
        except (ValueError, TypeError):
            continue
        yield (
            node.findtext("link") or "",
            node.findtext("title") or "",
            node.findtext("description") or "",
            date,
        )


def topic(source, title):
    if source == "arXiv":
        return "Research · preprint"
    if source == "Databricks" or re.search(
        r"dataset|analytics|warehouse|database|\bSQL\b", title, re.IGNORECASE
    ):
        return "Data science"
    if re.search(
        r"fine-tun|training|inference|neural|deep learning|faster|transformer",
        title,
        re.IGNORECASE,
    ):
        return "Machine learning"
    if re.search(r"claude|gpt|gemini|llama|model", title, re.IGNORECASE):
        return "AI models"
    return "AI industry" if source == "TechCrunch" else "Applied AI"


def candidates(source, now, body):
    host = urlsplit(FEEDS[source]).hostname
    if source == "arXiv":
        host = "arxiv.org"
    lookups = 0
    for url, title, desc, date in items(source, body):
        if not url.startswith(f"https://{host}/") or not date.tzinfo:
            continue
        age = (now - date).total_seconds() / 3600
        title = clean(title)
        if not 0 <= age <= 48 or not 12 <= len(title) <= 120:
            continue
        if source == "arXiv" and "Announce Type: new " not in desc:
            continue
        desc = clean(desc.split("Abstract:")[-1])
        desc = re.split(r"(?<=[.!?])\s+", desc)[0]
        if len(desc.split()) > 24 or len(desc) > 167:
            desc = (
                " ".join(desc.split()[:24])[:167].rsplit(" ", 1)[0].rstrip(",. …") + "…"
            )
        if len(desc) < 38 and not METRIC.search(title):
            continue
        if len(desc) < 38:
            if source != "Hugging Face" or lookups >= 3:
                continue
            try:
                lookups += 1
                page = fetch(url)
            except subprocess.SubprocessError:
                continue
            paragraphs = re.findall(r"<p(?: [^>]*)?>(.*?)</p>", page, re.DOTALL)
            sentences = [
                line
                for para in paragraphs
                for line in re.split(r"(?<=[.!?])\s+", clean(para))
                if 50 <= len(line) <= 158
                and len(line.split()) <= 22
                and METRIC.search(line)
            ]
            if not sentences:
                continue
            desc = sentences[0]
        score = (
            -age
            + 16 * bool(METRIC.search(title + " " + desc))
            + 10 * bool(re.search("GPT|Claude|Gemini|OpenAI", title, re.IGNORECASE))
        )
        if len(title) > 90:
            score -= 12
        if source == "arXiv":
            score -= 13
        yield (
            score,
            {
                "title": title,
                "url": url,
                "source": source,
                "topic": topic(source, title),
                "summary": desc,
                "published": date.astimezone(UTC).isoformat(),
            },
        )


def similar(a, b):
    left, right = (set(re.findall(r"[a-z0-9]+", title.casefold())) for title in (a, b))
    return a.casefold() == b.casefold() or len(left & right) >= max(
        4, 0.65 * len(left | right)
    )


def select(pool, archive):
    seen = [s for edition in archive for s in edition["stories"]]
    chosen = []
    for _ in range(3):
        used = {s["topic"] for s in chosen}
        order = sorted(
            pool, key=lambda x: x[0] - 16 * (x[1]["topic"] in used), reverse=True
        )
        for _, story in order:
            if any(s["source"] == story["source"] for s in chosen):
                continue
            if any(
                s["url"].split("?")[0] == story["url"].split("?")[0]
                or similar(s["title"], story["title"])
                for s in seen + chosen
            ):
                continue
            chosen.append(story)
            break
    return chosen


def collect(source, now):
    try:
        return list(candidates(source, now, fetch(FEEDS[source])))
    except (ValueError, ET.ParseError, subprocess.SubprocessError) as exc:
        print(source, type(exc).__name__)
        return []


def rss(archive):
    root = ET.Element("rss", version="2.0")
    channel = ET.SubElement(root, "channel")
    for key, value in {
        "title": "Fieldnote",
        "link": HOME,
        "description": "Three stories or fewer on AI, data and machine learning.",
    }.items():
        ET.SubElement(channel, key).text = value
    for edition in archive:
        for story in edition["stories"]:
            item = ET.SubElement(channel, "item")
            for key, value in {
                "title": story["title"],
                "link": story["url"],
                "guid": story["url"],
                "description": html.escape(story["source"] + " — " + story["summary"]),
                "pubDate": format_datetime(datetime.fromisoformat(story["published"])),
            }.items():
                ET.SubElement(item, key).text = value
    ET.indent(root)
    return ET.tostring(root, encoding="utf-8", xml_declaration=True) + b"\n"


def publish(now, site=SITE, loader=collect):
    target = site / "editions.json"
    archive = json.loads(target.read_text()) if target.exists() else []
    today = now.date().isoformat()
    if archive and archive[0]["date"] >= today:
        print("Edition already published.")
        return
    with ThreadPoolExecutor(max_workers=6) as executor:
        pool = [
            s
            for batch in executor.map(lambda src: loader(src, now), FEEDS)
            for s in batch
        ]
    stories = select(pool, archive)
    if not stories:
        raise RuntimeError("No fresh stories. Keeping previous edition.")
    edition = {"date": today, "stories": stories}
    archive = [edition] + archive
    xml = rss(archive[:30])
    ET.fromstring(xml)
    (site / "feed.xml").write_bytes(xml)
    target.write_text(json.dumps(archive, ensure_ascii=False, indent=2) + "\n")
    print(today, [s["source"] for s in stories])


if __name__ == "__main__":
    publish(datetime.now(UTC))
