from pathlib import Path
import re
base=Path('g:/My Drive/Callimar')
html_file=base/'Dashboard.html'
text=html_file.read_text(encoding='utf-8')
# extract style
m_style=re.search(r'<style>(.*?)</style>', text, re.S)
m_script=re.search(r'<script[^>]*type="module"[^>]*>(.*?)</script>', text, re.S)
if not m_style or not m_script:
    raise SystemExit('Style or script block not found')
style_content=m_style.group(1).strip() + '\n'
script_content=m_script.group(1).strip() + '\n'
# write CSS
css_dir=base/'css'
css_dir.mkdir(exist_ok=True)
(js_dir:=base/'js').mkdir(exist_ok=True)
(css_file:=css_dir/'style.css').write_text(style_content, encoding='utf-8')
(js_file:=js_dir/'dashboard.js').write_text(script_content, encoding='utf-8')
# replace html slices
new_text=re.sub(r'<style>.*?</style>', '<link rel="stylesheet" href="css/style.css" />', text, flags=re.S)
new_text=re.sub(r'<script[^>]*type="module"[^>]*>.*?</script>', '<script type="module" src="js/dashboard.js"></script>', new_text, flags=re.S)
html_file.write_text(new_text, encoding='utf-8')
print('OK')
