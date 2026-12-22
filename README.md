# Fieldnote

[Daily brief](https://kanizmadix.github.io/fieldnote-ai/) · [RSS](https://kanizmadix.github.io/fieldnote-ai/feed.xml) · [Publish history](https://github.com/kanizmadix/fieldnote-ai/actions/workflows/publish.yml)

One minute of reading on AI, data science and machine learning. Up to three stories per day, each linked directly to the publisher. The static site includes original procedural artwork, reduced motion, light and dark themes, local bookmarks and a searchable archive. Search across headlines, sources, topics and summaries, or combine terms with the calendar to filter by edition date. Copy the URL to share a search. The archive retains all published editions while RSS carries the latest 30.

## Run locally

Use Python 3.11 or newer. No keys, packages or database are needed.

```sh
python3 -m unittest discover -s tests
python3 -m http.server 8000 --directory site
```

Visit http://localhost:8000. Run `python3 scripts/brief.py` with curl installed to generate the next eligible UTC edition.

## Selection and publication

The collector checks OpenAI, Anthropic, Google DeepMind, Google AI, Hugging Face, AWS Machine Learning, Databricks, TechCrunch and arXiv cs.LG. Only articles dated within the previous 48 hours qualify. Ranking weighs recency, numeric evidence, major model news and topic diversity. Each edition uses different publishers. URL and headline checks reduce repetition across the archive.

December 1–21, 2026 editions are retrospectives assembled on December 22 from dated publisher pages. Each uses the source date, and the archive marks these editions as retrospective. The December 22 launch edition was edited by hand. Subsequent issues use headlines and short attributed extracts, including some truncated sentences. Numbers reflect publisher claims. Hardware and test conditions can vary. Preprints may change before peer review. Follow the source links for context and corrections.

GitHub Actions runs at 02:43 UTC (08:13 IST) with a fallback at 06:43 UTC. If no fresh item qualifies, the previous edition stays available. A successful edition blocks repeat publication that day. Manual runs also test the live feeds in a temporary directory. The owner is credited as author and GitHub Actions as committer. Only the JSON archive and RSS feed are committed automatically.

For a fork, replace the repository guard and author in the publish workflow, the HOME constant in scripts/brief.py and the GitHub links. Enable GitHub Pages using GitHub Actions. Check each publisher’s terms before redistributing their material.

## Licensing

Code and original graphics are MIT licensed. DM Sans and Newsreader are bundled under their respective SIL Open Font Licenses in site/fonts. Third-party headlines, excerpts and linked articles remain subject to their publishers’ rights.
