import { randomUUID } from 'node:crypto';

const MAX_INLINE_BYTES = 1_000_000;
const DATA_MARKER = '__SINA_RESULT_JSON__';

/** Dispatch through the canonical DSH executor using the live session Agent. */
export async function executeSessionTool(tools, exec, name, args) {
  const agent = exec?.agent;
  if (!agent?.session?.id || typeof tools?.execute !== 'function' || typeof tools?.get !== 'function') {
    throw new Error('A live DSH session-scoped tool executor is required.');
  }
  if (exec.signal?.aborted) throw new Error('The DSH tool call was cancelled.');
  if (!exec.signal || typeof exec.signal.addEventListener !== 'function') {
    throw new Error('The DSH tool call did not provide its cancellation signal.');
  }
  if (!tools.get(name, agent)) throw new Error(`The DSH session does not expose the approved ${name} tool.`);
  const batch = await tools.execute({
    calls: [{ type: 'tool-call', id: `sina-${randomUUID()}`, name, arguments: JSON.stringify(args) }],
    agent,
    signal: exec.signal,
  });
  const result = batch?.results?.[0]?.result;
  if (!result) throw new Error('The DSH executor returned no result.');
  if (result.isError) {
    const detail = result.error?.message ?? result.content?.filter(item => item.type === 'text').map(item => item.text).join('\n');
    throw new Error(detail || `${name} failed in the DSH executor.`);
  }
  const value = Object.hasOwn(result, 'value') ? result.value : result.content;
  if (Buffer.byteLength(JSON.stringify(value ?? null)) > MAX_INLINE_BYTES) throw new Error('The DSH executor result exceeds Sina’s 1 MB inline limit.');
  return value;
}

function pythonLiteralJson(value) {
  const encoded = Buffer.from(JSON.stringify(value), 'utf8').toString('base64');
  return `__import__('base64').b64decode('${encoded}').decode('utf-8')`;
}

/** Wrap source to inject bounded immutable input snapshots and optionally emit a dataframe result. */
export function wrapPython({ code, inputs, outputVariable, captureDataFrame = false }) {
  const inputsJson = JSON.stringify(inputs);
  const inputBytes = Buffer.byteLength(inputsJson);
  if (inputBytes > 500_000) throw new Error('Python inputs exceed the 500 KB session-executor transfer limit. Filter or aggregate the data first.');
  const source = Buffer.from(code, 'utf8').toString('base64');
  const outputName = outputVariable ? JSON.stringify(outputVariable) : 'None';
  return [
    'import base64, contextlib, io, json, pandas as pd',
    `__sina_input_payload = json.loads(${pythonLiteralJson(inputsJson)})`,
    "sina_inputs = {key: pd.DataFrame(value['rows'], columns=value['columns']) for key, value in __sina_input_payload.items()}",
    `__sina_code = base64.b64decode('${source}').decode('utf-8')`,
    "__sina_ns = {'pd': pd, 'pandas': pd, 'sina_inputs': sina_inputs}",
    "__sina_before = set(__sina_ns)",
    '__sina_stdout = io.StringIO()',
    'with contextlib.redirect_stdout(__sina_stdout):',
    "    exec(compile(__sina_code, '<sina-session-code>', 'exec'), __sina_ns, __sina_ns)",
    ...(captureDataFrame ? [
      `__sina_output_name = ${outputName}`,
      "__sina_df = __sina_ns.get(__sina_output_name) if __sina_output_name else None",
      "if __sina_df is None: __sina_df = next((v for k, v in reversed(list(__sina_ns.items())) if k not in __sina_before and isinstance(v, pd.DataFrame)), None)",
      "if not isinstance(__sina_df, pd.DataFrame): raise ValueError('Python code must assign a pandas DataFrame to output_variable or a new variable.')",
      "def __sina_cell(v):",
      '    if pd.isna(v): return None',
      '    if hasattr(v, "item"): v = v.item()',
      '    if hasattr(v, "isoformat"): return v.isoformat()',
      '    if isinstance(v, (str, int, float, bool)) or v is None: return v',
      '    return str(v)',
      "__sina_result = {'columns': [str(c) for c in __sina_df.columns], 'rows': [[__sina_cell(v) for v in row] for row in __sina_df.itertuples(index=False, name=None)], 'stdout': __sina_stdout.getvalue()[-20000:]}",
      `print('${DATA_MARKER}' + json.dumps(__sina_result, ensure_ascii=False, allow_nan=False, separators=(',', ':')))`,
    ] : [
      "print(json.dumps({'stdout': __sina_stdout.getvalue()[-20000:]}, ensure_ascii=False))",
    ]),
  ].join('\n');
}

export function readPythonResult(executorValue, { requireDataset = false } = {}) {
  const blocks = Array.isArray(executorValue) ? executorValue : executorValue?.content;
  const output = typeof executorValue === 'string' ? executorValue
    : typeof executorValue?.stdout === 'string' ? executorValue.stdout
    : typeof executorValue?.text === 'string' ? executorValue.text
      : Array.isArray(blocks) ? blocks.filter(block => block?.type === 'text').map(block => block.text).join('\n')
        : JSON.stringify(executorValue ?? null);
  if (Buffer.byteLength(output) > MAX_INLINE_BYTES) throw new Error('Python output exceeds Sina’s 1 MB inline limit.');
  if (requireDataset) {
    const markerAt = output.lastIndexOf(DATA_MARKER);
    if (markerAt < 0) throw new Error('Python completed without the Sina result envelope.');
    const parsed = JSON.parse(output.slice(markerAt + DATA_MARKER.length).trim());
    if (!Array.isArray(parsed.columns) || !Array.isArray(parsed.rows)) throw new Error('Python result did not contain a tabular dataset.');
    return parsed;
  }
  try {
    const parsed = JSON.parse(output);
    if (typeof parsed.stdout === 'string') return { stdout: parsed.stdout };
  } catch { /* Some DSH Python implementations return plain stdout text. */ }
  return { stdout: output };
}
