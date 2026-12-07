"""Keep local documentation links usable as applications move."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def test_local_documentation_links():
    pages = [ROOT / "README.md", ROOT / "design/screenshots/README.md",
             *(ROOT / "docs").rglob("*.md"), *(ROOT / "apps").glob("*/README.md")]
    missing = []
    for page in pages:
        for link in re.findall(r"\]\(([^)]+)\)", page.read_text()):
            if link.startswith(("http:", "https:", "#", "mailto:")):
                continue
            target = page.parent / link.split("#")[0]
            if not target.exists():
                missing.append((str(page.relative_to(ROOT)), link))
    assert not missing
