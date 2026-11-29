from pathlib import Path
import re,json,struct,hashlib,shutil,datetime
base=Path('D:/DSH'); work=base/'loader-work'; src=base/'dsh-extensions-source/desktop-loader'
original=(src/'particle-orb-loader-v5.html').read_text()
style=re.search(r'<style>(.*?)</style>',original,re.S)[1]
style=style[style.index('#voiceLoader'):].replace('background:transparent;opacity:1','background:var(--dsw-alias-bg-base, Canvas);opacity:1')
style+='\nhtml.workspace-loading #root{visibility:hidden} #voiceLoader{color-scheme:light dark} body[data-ds-dark-theme] #voiceLoader{color-scheme:dark} html.workspace-loading [data-dsh-boot]{visibility:hidden}\n'
script=re.search(r'<script>(.*?)</script>',original,re.S)[1]
# Keep the supplied particle equations and completion timing, omit demo autostart.
html=(work/'index.html').read_text()
html=html.replace('</head>','<style id="dsh-orb-loader-style">'+style+'</style>\n</head>')
html=html.replace('<div id="root"></div>','<div id="root"></div>\n<div id="voiceLoader" role="status" aria-label="Loading workspace"><canvas aria-hidden="true"></canvas></div>\n<script>'+script+'</script>')
(work/'index.html').write_text(html)
jsfile=work/'index-Ciz7DZxv.js'; js=jsfile.read_text()
old='await KJ(o,this.container)}catch(t){console.error(t)'
new='await KJ(o,this.container),await globalThis.voiceLoader?.finish()}catch(t){globalThis.voiceLoader?.hide(),console.error(t)'
assert js.count(old)==1
js=js.replace(old,new)
# The mount may replace #root, so the overlay remains a sibling outside React ownership.
jsfile.write_text(js)
(src/'loader.css').write_text(style)
(src/'loader.js').write_text(script)
archive=base/'resources/app.asar'
with archive.open('rb') as f:
    initial=f.read(16);header_size=struct.unpack_from('<I',initial,4)[0];json_size=struct.unpack_from('<I',initial,12)[0];header=json.loads(f.read(json_size));f.seek(0);data=f.read()
start=8+header_size
replacements={'dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/index.html':html.encode(),'dsh/node_modules/@deepseek-ai/dsh-web-frontend/dist/assets/index-Ciz7DZxv.js':js.encode()}
payload=bytearray(data[start:])
for name,content in replacements.items():
    entry=header
    for part in name.split('/'):entry=entry['files'][part]
    assert not entry.get('unpacked')
    entry['offset']=str(len(payload));entry['size']=len(content)
    if 'integrity' in entry:
        block=entry['integrity'].get('blockSize',4194304)
        entry['integrity']={'algorithm':'SHA256','hash':hashlib.sha256(content).hexdigest(),'blockSize':block,'blocks':[hashlib.sha256(content[i:i+block]).hexdigest() for i in range(0,len(content),block)]}
    payload.extend(content)
encoded=json.dumps(header,separators=(',',':'),ensure_ascii=False).encode()
length=4+len(encoded); padded=(length+3)//4*4
pickle=struct.pack('<II',padded,len(encoded))+encoded+b'\0'*(padded-length)
out=struct.pack('<II',4,len(pickle))+pickle+payload
candidate=work/'app.asar';candidate.write_bytes(out)
report={'original_sha256':hashlib.sha256(data).hexdigest(),'candidate_sha256':hashlib.sha256(out).hexdigest(),'files':{k:hashlib.sha256(v).hexdigest() for k,v in replacements.items()}}
(work/'patch.json').write_text(json.dumps(report,indent=2))
print('Prepared archive and two-file replacement; original installation unchanged.')
