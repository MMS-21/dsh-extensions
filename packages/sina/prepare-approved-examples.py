"""Build-time conversion only; no server/agent/model loop or user credentials."""
import json,zipfile,io,sys,hashlib
from pathlib import Path
import pandas as pd
source=Path(sys.argv[1]);target=Path(sys.argv[2]);target.mkdir(parents=True,exist_ok=True)
for file in source.glob('demo_*.zip'):
    with zipfile.ZipFile(file) as archive:
        state=json.loads(archive.read('state.json'))
        tables={}
        for name in archive.namelist():
            if name.endswith('.parquet'):
                frame=pd.read_parquet(io.BytesIO(archive.read(name)))
                tables[Path(name).stem]={'columns':list(frame.columns),'rows':json.loads(frame.to_json(orient='records',date_format='iso'))}
    output={'state':state,'tables':tables,'sha256':hashlib.sha256(file.read_bytes()).hexdigest()}
    (target/(file.stem+'.json')).write_text(json.dumps(output,ensure_ascii=False,allow_nan=False),encoding='utf-8')
print('Prepared public example data for native host import.')
