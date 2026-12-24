#!/usr/bin/env python3
"""Synchronise le carrousel de l'accueil avec les captures de chaque fiche."""
import json
import re
import sys
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit, unquote


class Catalogue(HTMLParser):
    def __init__(self):
        super().__init__()
        self.slugs = []
        self.captures = []
        self.current = None

    def handle_starttag(self, tag, attrs):
        values = dict(attrs)
        classes = set((values.get("class") or "").split())
        if tag == "article" and "card" in classes and values.get("id"):
            self.slugs.append(values["id"])
        if tag == "a" and "gallery-capture" in classes:
            self.current = {
                "href": values.get("href") or "",
                "title": values.get("data-viewer-title") or values.get("aria-label") or "",
                "alt": "",
            }
        if tag == "img" and self.current is not None:
            self.current["alt"] = values.get("alt") or ""

    def handle_endtag(self, tag):
        if tag == "a" and self.current is not None:
            self.captures.append(self.current)
            self.current = None


def main(root):
    index = root / "index.html"
    html = index.read_text(encoding="utf-8")
    catalogue = Catalogue()
    catalogue.feed(html)
    galleries = {}
    prefix = "https://salle-des-boss.invalid/"
    for slug in catalogue.slugs:
        if not re.fullmatch(r"[a-z0-9-]+", slug):
            raise ValueError(f"Identifiant de logiciel invalide : {slug}")
        fiche = root / "logiciels" / slug / "index.html"
        parser = Catalogue()
        parser.feed(fiche.read_text(encoding="utf-8"))
        entries = []
        for image in parser.captures:
            url = urlsplit(urljoin(prefix + f"logiciels/{slug}/", image["href"]))
            if url.netloc != "salle-des-boss.invalid" or not url.path.startswith("/assets/"):
                raise ValueError(f"Capture hors du site : {image['href']}")
            rel = unquote(url.path.lstrip("/"))
            if not (root / rel).is_file():
                raise FileNotFoundError(rel)
            entries.append({**image, "href": url.path.lstrip("/") + ("?" + url.query if url.query else "")})
        if not entries:
            raise ValueError(f"Aucune capture dans {fiche}")
        galleries[slug] = entries
        print(f"{slug} : {len(entries)} captures")
    if not galleries:
        raise ValueError("Aucune fiche dans le catalogue")
    data = json.dumps(galleries, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")
    pattern = r'(<script type="application/json" id="home-gallery-data">).*?(</script>)'
    html, count = re.subn(pattern, lambda m: m[1] + data + m[2], html, count=1, flags=re.DOTALL)
    if count != 1:
        raise ValueError("Bloc home-gallery-data introuvable")
    index.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    main(Path(sys.argv[1]))
