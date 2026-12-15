import sys,pathlib;sys.path.insert(0,str(pathlib.Path(__file__).resolve().parent));from current_build import RUNTIME_PATH
from pathlib import Path
import struct,json,re
from html.parser import HTMLParser
root=Path(__file__).resolve().parents[1]
class Page(HTMLParser):
 def __init__(self):super().__init__();self.ids=[];self.refs=[]
 def handle_starttag(self,tag,attrs):
  a=dict(attrs)
  if 'id' in a:self.ids.append(a['id'])
  if tag in ('script','link'):
   r=a.get('src') or a.get('href')
   if r and r.startswith('src/'):self.refs.append(r.split('?')[0])
p=Page();p.feed((root/'index.html').read_text());assert len(p.ids)==len(set(p.ids));assert all((root/f).is_file() for f in p.refs)
s=RUNTIME_PATH.read_text();assert set(re.findall(r"\$\('([^']+)'\)",s))<=set(p.ids)
b=(root/'assets/models/operators/harbor_operator_black_v121.glb').read_bytes();assert b[:4]==b'glTF' and len(b)==struct.unpack_from('<I',b,8)[0];g=json.loads(b[20:20+struct.unpack_from('<I',b,12)[0]]);assert g['skins'];assert {'Lobby_Hold','Idle_Gun','Run'}<=set(a['name'] for a in g['animations']);assert {'weapon_socket','wrist_L'}<=set(n.get('name') for n in g['nodes']);print('PASS: entrypoint, DOM hooks, GLB skin, animation clips and sockets')
