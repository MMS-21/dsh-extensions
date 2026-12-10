import React from 'react';
import { Alert, Box, Button, Dialog, DialogContent, DialogTitle, Typography } from '@mui/material';
import { apiRequest } from '../app/apiClient';
import { buildDictTableFromWorkspace } from '../app/tableThunks';

export type DatasetLineage = {
    version: string; kind?: string; source?: string; connection?: string; calculation?: string; inputs?: string[];
    transformation?: { language: 'python' | 'sql'; code: string };
};

export type DatasetPreview = {
    table: Parameters<typeof buildDictTableFromWorkspace>[0];
    app: { title: string; columns: string[] };
    rowCount: number;
    rows: (string | number | boolean | null)[][];
    lineage?: DatasetLineage;
};

export function DatasetProvenance({ lineage, open, label }: {
    lineage: DatasetLineage; open: (version: string) => void; label?: (version: string) => string;
}) {
    const { version, source, connection, calculation, transformation, inputs = [] } = lineage;
    const [showCode, setShowCode] = React.useState(false);
    const [copyStatus, setCopyStatus] = React.useState('');
    const code = transformation?.code ?? calculation;
    return <Box sx={{ px: 2, py: 1, flexShrink: 0 }}>
        <Typography variant="caption" component="div" color="text.secondary" title={version}>
            {source || connection || 'Source not recorded'} · Version {version.slice(0, 12)}
        </Typography>
        {code && <Button size="small" aria-expanded={showCode} onClick={() => {
            setCopyStatus('');
            setShowCode(value => !value);
        }}>{showCode ? 'Hide transformation' : 'View transformation'}</Button>}
        {showCode && code && <Box sx={{ minWidth: 0 }}>
            <Typography variant="caption">{transformation?.language.toUpperCase() || 'Recorded calculation'}</Typography>
            <Button size="small" onClick={async () => {
                try { await navigator.clipboard.writeText(code); setCopyStatus('Copied'); }
                catch { setCopyStatus('Clipboard unavailable. Select the code to copy it.'); }
            }}>Copy</Button>
            <Typography variant="caption" role="status">{copyStatus}</Typography>
            <Box component="pre" tabIndex={0} sx={{ m: 0, p: 1, maxHeight: 200, overflow: 'auto',
                bgcolor: 'action.hover', borderRadius: 1, fontSize: 12 }}><code>{code}</code></Box>
        </Box>}
        {inputs.length > 0 && <Box sx={{ display: 'flex', gap: 0.5, alignItems: 'center', flexWrap: 'wrap' }}>
            <Typography variant="caption">Inputs</Typography>
            {inputs.map(input => <Button key={input} size="small" title={input} onClick={() => open(input)}>
                {label?.(input) || input.slice(0, 12)}
            </Button>)}
        </Box>}
    </Box>;
}

export function DataUsed({ version }: { version: string }) {
    const [selected, setSelected] = React.useState<string>();
    const [preview, setPreview] = React.useState<DatasetPreview>();
    const [error, setError] = React.useState('');
    React.useEffect(() => {
        if (!selected) return;
        const controller = new AbortController();
        setPreview(undefined);
        setError('');
        apiRequest<DatasetPreview>('/api/sina-native/dataset-preview', {
            method: 'POST', headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ version: selected }), signal: controller.signal,
        }).then(({ data }) => { if (!controller.signal.aborted) setPreview(data); })
            .catch(error => { if (!controller.signal.aborted) setError(String(error.message || error)); });
        return () => controller.abort();
    }, [selected]);
    return <>
        <Button size="small" onClick={() => setSelected(version)}>Data used</Button>
        <Dialog open={!!selected} onClose={() => setSelected(undefined)} fullWidth maxWidth="md">
            <DialogTitle>{preview?.app.title || 'Data used'}</DialogTitle>
            <DialogContent>
                {selected !== version && <Button size="small" onClick={() => setSelected(version)}>Back to result data</Button>}
                {error ? <Alert severity="error">{error}</Alert> : !preview ? <Typography role="status">Loading dataset…</Typography> : <>
                    <DatasetProvenance lineage={preview.lineage ?? { version: selected! }} open={setSelected} />
                    <Typography variant="caption">{preview.rows.length.toLocaleString()} of {preview.rowCount.toLocaleString()} rows</Typography>
                    <Box sx={{ overflow: 'auto', '& td, & th': { textAlign: 'left', px: 1, py: 0.5 } }}>
                        <table aria-label="Dataset sample">
                            <thead><tr>{preview.app.columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
                            <tbody>{preview.rows.map((row, index) => <tr key={index}>
                                {row.map((cell, column) => <td key={column}>{String(cell ?? '')}</td>)}
                            </tr>)}</tbody>
                        </table>
                    </Box>
                </>}
                <Button onClick={() => setSelected(undefined)}>Close</Button>
            </DialogContent>
        </Dialog>
    </>;
}
