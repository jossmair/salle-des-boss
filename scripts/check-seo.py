"""Check SEO metadata and canonical URLs in the deployed artifact."""
import json
import sys
import xml.etree.ElementTree as ET
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(sys.argv[1])
BASE = "https://jossmair.github.io/salle-des-boss/"
NS = {"s": "http://www.sitemaps.org/schemas/sitemap/0.9",
      "image": "http://www.google.com/schemas/sitemap-image/1.1"}
class Head(HTMLParser):
    def __init__(self):
        super().__init__()
        self.in_head = False
        self.in_json = False
        self.data = ""
        self.json = []
        self.meta = {}
        self.canon = []
        self.title = ""
        self.in_title = False
    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if tag == "head":
            self.in_head = True
        if not self.in_head:
            return
        if tag == "meta":
            key = attrs.get("name") or attrs.get("property")
            if key:
                assert key not in self.meta, f"Duplicate metadata: {key}"
                self.meta[key] = attrs.get("content", "")
        if tag == "link" and attrs.get("rel") == "canonical":
            self.canon.append(attrs.get("href"))
        if tag == "title":
            self.in_title = True
        if tag == "script" and attrs.get("type") == "application/ld+json":
            self.in_json = True
            self.data = ""
    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_json:
            self.data += data
    def handle_endtag(self, tag):
        if tag == "head":
            self.in_head = False
        if tag == "title":
            self.in_title = False
        if tag == "script" and self.in_json:
            self.json.append(json.loads(self.data))
            self.in_json = False

expected = {"", "a-propos/", *("logiciels/" + slug + "/" for slug in
            ("pdfnorris", "voxcalibur", "mandalens", "gandalfabet", "tbi-wan", "keygolas"))}
sitemap = (ROOT / "sitemap.xml").read_bytes()
assert sitemap == (ROOT / "assets/sitemap.xml").read_bytes()
urls = ET.fromstring(sitemap).findall("s:url", NS)
assert len(urls) == len(expected)
seen = set()
titles = set()
descs = set()
for entry in urls:
    url = entry.find("s:loc", NS).text
    assert url.startswith(BASE)
    path = url[len(BASE):]
    assert path in expected and path not in seen
    seen.add(path)
    html = (ROOT / path / "index.html").read_text(encoding="utf-8")
    head = Head()
    head.feed(html)
    assert head.canon == [url]
    assert head.meta["og:url"] == url
    assert head.title and head.title not in titles
    assert head.meta["description"] and head.meta["description"] not in descs
    titles.add(head.title)
    descs.add(head.meta["description"])
    assert "noindex" not in head.meta.get("robots", "").lower()
    assert len(head.json) == 1
    graph = head.json[0]["@graph"]
    if path.startswith("logiciels/"):
        app = next(item for item in graph if item["@type"] == "SoftwareApplication")
        assert app["url"] == url and app["offers"]["price"] == "0"
    for image in entry.findall("image:image/image:loc", NS):
        assert image.text.startswith(BASE)
        assert (ROOT / urlsplit(image.text).path.removeprefix(urlsplit(BASE).path)).is_file()
assert seen == expected
print("SEO : 8 pages canoniques, titres/descriptions distincts, JSON-LD et images valides.")
