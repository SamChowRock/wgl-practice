"""Verify references in the static Pages artifact, including chapter fragments."""
import sys
from collections import Counter
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urlsplit


class Page(HTMLParser):
    def __init__(self, path):
        super().__init__()
        self.links = []
        self.ids = []
        self.feed(path.read_text(encoding="utf-8"))
        self.close()

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if "id" in attrs:
            self.ids.append(attrs["id"])
        attribute = {"a": "href", "link": "href", "img": "src", "script": "src"}.get(tag)
        if attrs.get(attribute):
            self.links.append(attrs[attribute])


root = Path(sys.argv[1]).resolve()
if not (root / "index.html").is_file():
    sys.exit("Missing index.html in " + str(root))
pages = {path: Page(path) for path in root.rglob("*.html")}
errors = []
references = 0
for path, page in pages.items():
    for anchor, count in Counter(page.ids).items():
        if count > 1:
            errors.append(f"{path.relative_to(root)}: duplicate id {anchor}")
    for link in page.links:
        url = urlsplit(link)
        if url.scheme or url.netloc:
            continue
        references += 1
        target = (path.parent / unquote(url.path)).resolve() if url.path else path
        if target.is_dir():
            target = target / "index.html"
        if not target.is_relative_to(root) or not target.is_file():
            errors.append(f"{path.relative_to(root)}: missing or out-of-site target {link}")
        elif url.fragment and target in pages and unquote(url.fragment) not in pages[target].ids:
            errors.append(f"{path.relative_to(root)}: missing anchor {link}")
if errors:
    sys.exit("\n".join(errors))
print(f"Verified {len(pages)} HTML pages and {references} local references.")
