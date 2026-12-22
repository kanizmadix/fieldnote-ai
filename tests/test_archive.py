import json
import unittest
from datetime import date, datetime
from urllib.parse import urlsplit

from scripts.brief import SITE, rss


class ArchiveTests(unittest.TestCase):
    def test_december_and_archive_integrity(self):
        editions = json.loads((SITE / "editions.json").read_text())
        days = [date.fromisoformat(e["date"]) for e in editions]
        self.assertEqual(days, sorted(set(days), reverse=True))
        self.assertTrue({date(2026, 12, i) for i in range(1, 23)} <= set(days))
        urls = set()
        for edition in editions:
            stories = edition["stories"]
            self.assertTrue(1 <= len(stories) <= 3)
            self.assertEqual(len(stories), len({s["source"] for s in stories}))
            for story in stories:
                published = (
                    datetime.fromisoformat(story["published"]).date().isoformat()
                )
                if edition.get("retrospective"):
                    self.assertEqual(published, edition["date"])
                self.assertLessEqual(published, edition["date"])
                self.assertEqual(urlsplit(story["url"]).scheme, "https")
                self.assertNotIn(story["url"], urls)
                urls.add(story["url"])
        self.assertEqual((SITE / "feed.xml").read_bytes(), rss(editions[:30]))
