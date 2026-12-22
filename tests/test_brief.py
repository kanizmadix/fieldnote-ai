import json
import tempfile
import unittest
import xml.etree.ElementTree as ET
from datetime import UTC, datetime, timedelta
from pathlib import Path
from unittest.mock import Mock, patch

from scripts.brief import FEEDS, candidates, collect, publish, select

NOW = datetime(2026, 12, 22, 10, tzinfo=UTC)
FEED = """<rss><channel><item><title>New model &amp; benchmark</title>
<pubDate>Tue, 22 Dec 2026 08:00:00 GMT</pubDate>
<link>https://openai.com/index/demo</link>
<description><![CDATA[<p>The model is 15% faster on this particular task.</p> More text.]]></description>
</item></channel></rss>"""


def sample(source, now):
    return [
        (
            1,
            {
                "title": "New update from " + source,
                "url": FEEDS[source] + "/story",
                "source": source,
                "summary": "A & B",
                "topic": "AI",
                "published": now.isoformat(),
            },
        )
    ]


class TestBrief(unittest.TestCase):
    def test_filter(self):
        story = next(iter(candidates("OpenAI", NOW, FEED)))[1]
        self.assertEqual(
            story["summary"], "The model is 15% faster on this particular task."
        )
        for when in [NOW - timedelta(days=1), NOW + timedelta(days=3)]:
            self.assertFalse(list(candidates("OpenAI", when, FEED)))
        for replacement in [
            "https://openai.com.bad",
            "http://openai.com",
            "javascript:alert(1)",
        ]:
            self.assertFalse(
                list(
                    candidates(
                        "OpenAI", NOW, FEED.replace("https://openai.com", replacement)
                    )
                )
            )

    @patch("scripts.brief.fetch", return_value="<broken")
    def test_bad_feed(self, _):
        self.assertEqual(collect("OpenAI", NOW), [])

    def test_diversity(self):
        pool = [sample(s, NOW)[0] for s in FEEDS]
        top = select(pool + pool, [])
        self.assertEqual(len({s["source"] for s in top}), 3)
        self.assertEqual(len(top), 3)
        self.assertFalse(select(pool[:3], [{"stories": top}]))

    def test_publish(self):
        with tempfile.TemporaryDirectory() as folder:
            site = Path(folder)
            publish(NOW, site, sample)
            original = (site / "editions.json").read_bytes()
            self.assertEqual(len(json.loads(original)[0]["stories"]), 3)
            self.assertEqual(len(ET.parse(site / "feed.xml").findall(".//item")), 3)
            loader = Mock(return_value=[])
            publish(NOW, site, loader)
            loader.assert_not_called()
            with self.assertRaises(RuntimeError):
                publish(NOW + timedelta(days=1), site, loader)
            self.assertEqual((site / "editions.json").read_bytes(), original)

    def test_all_editions_remain_searchable_beyond_rss_window(self):
        with tempfile.TemporaryDirectory() as folder:
            site = Path(folder)
            archive = [
                {"date": (NOW - timedelta(days=i)).date().isoformat(), "stories": []}
                for i in range(1, 32)
            ]
            path = site / "editions.json"
            path.write_text(json.dumps(archive))
            publish(NOW, site, sample)
            self.assertEqual(json.loads(path.read_text())[1:], archive)
