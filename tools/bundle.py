"""把所有檔案合成一個 HTML，方便傳給人或放上只收單一檔案的地方。

用法：python3 tools/bundle.py [輸出檔]
如果有 private/eggs.js，會用它代替 data/eggs.js（private/ 不會上傳到 GitHub）。
"""
import base64
import pathlib
import re
import sys

root = pathlib.Path(__file__).resolve().parent.parent
html = (root / 'index.html').read_text(encoding='utf-8')


def source(name):
    private = root / 'private' / pathlib.Path(name).name
    if name.startswith('data/') and private.exists():
        return private.read_text(encoding='utf-8')
    return (root / name).read_text(encoding='utf-8')


names = re.findall(r'<script src="([^"]+)"></script>', html)
html = re.sub(r'\s*<script src="[^"]+"></script>', '', html)
html = re.sub(
    r'<link rel="stylesheet" href="(css/[^"]+)" />',
    lambda m: '<style>\n' + (root / m[1]).read_text(encoding='utf-8') + '</style>',
    html,
)
# 字體放進檔案內
html = re.sub(
    r'\.\./fonts/([a-z0-9.-]+\.woff2)',
    lambda m: 'data:font/woff2;base64,' + base64.b64encode((root / 'fonts' / m[1]).read_bytes()).decode(),
    html,
)
html = re.sub(r'\s*<link rel="preload"[^>]*>', '', html)
# 單一檔案不能安裝，拿走安裝用的檔案
html = re.sub(r'\s*<link rel="(?:manifest|icon|apple-touch-icon)"[^>]*>', '', html)
code = '\n'.join(source(n) for n in names)
html = html.replace('</body>', '<script>\nwindow.LB_ALONE = 1;\n{\n' + code + '}\n</script>\n  </body>')
out = pathlib.Path(sys.argv[1]) if len(sys.argv) > 1 else root / 'dist/index.html'
out.parent.mkdir(parents=True, exist_ok=True)
out.write_text(html, encoding='utf-8')
print(out, len(html))
