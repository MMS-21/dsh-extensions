/** RFC-style comma separated import, bounded by the host before parsing. */
export function parseCsv(text, { delimiter = ',' } = {}) {
  if (delimiter !== ',' && delimiter !== '\t') throw new Error('Unsupported separated-text delimiter.');
  const records = []; let row = [], cell = '', quoted = false, closed = false;
  text = text.replace(/^\uFEFF/, '');
  const pushCell = () => { row.push(cell); cell = ''; closed = false; };
  const pushRow = () => { pushCell(); records.push(row); row = []; if (records.length > 100001) throw new Error('CSV exceeds the in-memory adapter limit: 100,000 data rows.'); };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++; }
      else if (ch === '"') { quoted = false; closed = true; }
      else cell += ch;
    } else if (ch === delimiter) pushCell();
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; pushRow(); }
    else if (ch === '"' && !cell && !closed) quoted = true;
    else { if (closed || ch === '"') throw new Error('Malformed CSV quoting.'); cell += ch; }
  }
  if (quoted) throw new Error('CSV contains an unclosed quoted field.');
  if (cell || row.length || closed) pushRow();
  if (!records.length) throw new Error('CSV is empty.');
  const columns = records.shift().map(name => name.trim());
  const rows = records.map(row => row.map(value => {
    if (value === '') return null;
    if (/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(value)) {
      const number = Number(value);
      if (Number.isFinite(number) && (!Number.isInteger(number) || Number.isSafeInteger(number))) return number;
    }
    return value;
  }));
  return { columns, rows };
}
