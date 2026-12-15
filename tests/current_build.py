"""Live runtime file, read from index.html (Python twin of current-build.cjs)."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
_html = (ROOT / 'index.html').read_text(encoding='utf8')
RUNTIME_FILE = re.search(r'src="src/(aegis-\d+\.\d+\.\d+\.js)\?v=\d+"', _html).group(1)
RUNTIME_PATH = ROOT / 'src' / RUNTIME_FILE
