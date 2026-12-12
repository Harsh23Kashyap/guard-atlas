import hashlib,json,urllib.request
from pathlib import Path
pin=json.loads(Path('SOURCE_PIN.json').read_text())
url=f"https://raw.githubusercontent.com/rosqual/rosdiscover/{pin['tool_commit']}/src/rosdiscover/recover/symbolic.py"
data=urllib.request.urlopen(url,timeout=60).read()
assert hashlib.sha256(data).hexdigest()==pin['local_source_hashes']['symbolic.py']
Path('build').mkdir(exist_ok=True)
Path('build/symbolic.py').write_bytes(data)
print('Verified pinned native expression source')
