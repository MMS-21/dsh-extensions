// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
// Native Sina integration of the Data Formulator load-plan interaction.
import React from 'react';
import { radius } from '../app/tokens';
import { Alert, Box, Button, Card, Checkbox, FormControlLabel, Typography } from '@mui/material';
import { apiRequest } from '../app/apiClient';

type PlanRef = { id: string; sessionId: string };
type Item = { schema: string; table: string; connectionId: string; columns?: string[];
    filter?: { column: string; operator: string; value?: string } };
type Receipt = { version: string; rowCount: number };
type Plan = { title: string; items: Item[]; receipts: Record<number, Receipt> };
type Preview = { columns: { name: string; type: string }[]; estimatedRows: number | null;
    rows: Record<string, unknown>[] };

async function request<T>(plan: PlanRef, action: string, index?: number) {
    const { data } = await apiRequest<T>('/api/sina-native/load-plan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Sina-View-Id': plan.sessionId },
        body: JSON.stringify({ action, id: plan.id, index }),
    });
    return data;
}

const filterLabel = { eq: '=', gt: '>', lt: '<', contains: 'contains', isNull: 'is NULL' };

export function SinaLoadPlanCard({ id, sessionId }: PlanRef) {
    const ref = React.useMemo(() => ({ id, sessionId }), [id, sessionId]);
    const [plan, setPlan] = React.useState<Plan>();
    const [selected, setSelected] = React.useState<number[]>([]);
    const [previews, setPreviews] = React.useState<Record<number, Preview>>({});
    const [statuses, setStatuses] = React.useState<Record<number, string>>({});
    const [error, setError] = React.useState('');
    const [busy, setBusy] = React.useState(false);
    const pending = React.useRef(false);
    const stop = React.useRef(false);
    React.useEffect(() => {
        let active = true;
        request<Plan>(ref, 'read').then(data => {
            if (!active) return;
            setPlan(data);
            setSelected(data.items.flatMap((_, index) => data.receipts[index] ? [] : [index]));
        }).catch(failure => { if (active) setError(String(failure?.message || failure)); });
        return () => { active = false; stop.current = true; };
    }, [ref]);
    const preview = async (index: number) => {
        if (pending.current) return;
        pending.current = true;
        setBusy(true); setError('');
        try {
            const data = await request<Preview>(ref, 'preview', index);
            setPreviews(current => ({ ...current, [index]: data }));
        } catch (failure) { setError(String((failure as Error)?.message || failure)); }
        finally { pending.current = false; setBusy(false); }
    };
    const approve = async () => {
        if (pending.current || !plan) return;
        pending.current = true;
        stop.current = false;
        setBusy(true); setError('');
        try {
            for (const index of selected) {
                if (stop.current) break;
                if (plan.receipts[index]) continue;
                setStatuses(current => ({ ...current, [index]: 'Importing…' }));
                try {
                    const receipt = await request<Receipt>(ref, 'approve-import', index);
                    setPlan(current => current && ({ ...current, receipts: { ...current.receipts, [index]: receipt } }));
                    setStatuses(current => ({ ...current, [index]: '' }));
                } catch (failure) {
                    setStatuses(current => ({ ...current, [index]: String((failure as Error)?.message || failure) }));
                }
            }
        } finally { pending.current = false; setBusy(false); }
    };

    return <Card variant="outlined" onClick={event => event.stopPropagation()} sx={{ p: 1, mt: 0.5, borderRadius: radius.sm }}>
        <Typography variant="subtitle2">{plan?.title || 'Load plan'}</Typography>
        {error && <Alert severity="error" sx={{ mt: 0.5 }}>{error}</Alert>}
        {!plan && !error && <Typography variant="body2" role="status">Loading plan…</Typography>}
        {plan?.items.map((item, index) => {
            const receipt = plan.receipts[index];
            const sample = previews[index];
            const filter = item.filter;
            return <Box key={index} sx={{ pt: 0.75, mt: 0.75, borderTop: 1, borderColor: 'divider' }}>
                <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                    <FormControlLabel control={<Checkbox size="small" disabled={busy || !!receipt}
                        checked={!!receipt || selected.includes(index)} onChange={(_, checked) =>
                            setSelected(current => checked ? [...current, index] : current.filter(value => value !== index))} />}
                        label={<Typography variant="body2">{item.schema}.{item.table}</Typography>} />
                    <Button size="small" disabled={busy} onClick={() => void preview(index)}>
                        {sample ? 'Refresh preview' : 'Preview'}
                    </Button>
                </Box>
                <Typography variant="caption" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>
                    {item.columns?.join(', ') || 'All columns'}{filter && ` · ${filter.column} ${filterLabel[filter.operator as keyof typeof filterLabel]} ${filter.value || ''}`}
                </Typography>
                {receipt && <Typography variant="body2" color="success.main">Imported {receipt.rowCount.toLocaleString()} rows into Connected data</Typography>}
                {statuses[index] && <Typography variant="body2" role="status">{statuses[index]}</Typography>}
                {sample && <Box sx={{ mt: 0.5, overflowX: 'auto' }}>
                    <Typography variant="caption">{sample.rows.length} sample rows
                        {sample.estimatedRows !== null && ` · About ${sample.estimatedRows.toLocaleString()} rows`}</Typography>
                    <Box component="table" sx={{ textAlign: 'left', fontSize: 12, borderSpacing: '8px 2px' }}>
                        <thead><tr>{sample.columns.map(column => <th key={column.name}>{column.name}</th>)}</tr></thead>
                        <tbody>{sample.rows.map((row, index) => <tr key={index}>{sample.columns.map(column =>
                            <td key={column.name}>{row[column.name] == null ? '—' :
                                (typeof row[column.name] === 'object' ? JSON.stringify(row[column.name]) : String(row[column.name])).slice(0, 180)}</td>)}</tr>)}</tbody>
                    </Box>
                </Box>}
            </Box>;
        })}
        {plan && <Box sx={{ display: 'flex', gap: 1, mt: 1 }}>
            <Button size="small" variant="contained" disabled={busy || !selected.some(index => !plan.receipts[index])}
                onClick={() => void approve()}>Approve and import selected</Button>
            {busy && Object.values(statuses).includes('Importing…') &&
                <Button size="small" onClick={() => { stop.current = true; }}>Stop after current import</Button>}
        </Box>}
    </Card>;
}
