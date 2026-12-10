// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
import React from 'react';
import DOMPurify from 'dompurify';
import { Alert, Box, Button } from '@mui/material';
import { useDispatch, useSelector } from 'react-redux';
import { apiRequest } from '../app/apiClient';
import { dfActions, type DataFormulatorState } from '../app/dfSlice';
import { ReportView } from '../views/ReportView';

type SavedEdit = { content: string | null; revision: string | null };

async function reportRequest(id: string, request: object) {
    const { data } = await apiRequest<SavedEdit>('/api/sina-native/report-editor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...request, id }),
    });
    return data;
}

const sanitize = (content: string) => DOMPurify.sanitize(content, {
    USE_PROFILES: { html: true },
    FORBID_TAGS: ['style', 'form', 'input', 'button'],
    FORBID_ATTR: ['style', 'srcset'],
});

export function SinaReportCanvas({ reportId }: { reportId: string }) {
    const dispatch = useDispatch();
    const content = useSelector((state: DataFormulatorState) => state.generatedReports.find(report => report.id === reportId)?.content);
    const id = /:(report-[a-f0-9]{64}):report$/.exec(reportId)?.[1];
    const [loaded, setLoaded] = React.useState<SavedEdit>();
    const [savedContent, setSavedContent] = React.useState<string>();
    const [error, setError] = React.useState('');
    const [saving, setSaving] = React.useState(false);
    const pending = React.useRef(false);
    const original = React.useRef(content);

    React.useEffect(() => {
        if (!id) return;
        let active = true;
        reportRequest(id, { action: 'read' }).then(saved => {
            if (!active) return;
            setLoaded(saved);
            if (saved.content === null) setSavedContent(original.current);
            else {
                const clean = sanitize(saved.content);
                setSavedContent(clean);
                dispatch(dfActions.updateGeneratedReportContent({ id: reportId, content: clean }));
            }
        }).catch(failure => { if (active) setError(String(failure?.message || failure)); });
        return () => { active = false; };
    }, [dispatch, id, reportId]);

    const save = async () => {
        if (!id || !loaded || !content || pending.current) return;
        pending.current = true;
        setSaving(true); setError('');
        try {
            const clean = sanitize(content);
            const result = await reportRequest(id, { action: 'save', revision: loaded.revision, content: clean });
            setLoaded({ content: clean, revision: result.revision });
            setSavedContent(content);
        } catch (failure) {
            setError(String((failure as Error)?.message || failure));
        } finally { pending.current = false; setSaving(false); }
    };
    return <Box sx={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0, width: '100%', overflow: 'hidden' }}>
        {id && <Box sx={{ display: 'flex', justifyContent: 'flex-end', gap: 1, px: 1, flexShrink: 0 }}>
            {error && <Alert severity="error">{error}</Alert>}
            <Button size="small" onClick={() => void save()} disabled={!loaded || !content || content === savedContent || saving}>
                {saving ? 'Saving…' : 'Save report edits'}
            </Button>
        </Box>}
        <Box sx={{ display: 'flex', flex: 1, minHeight: 0, overflow: 'hidden' }}>
            {(!id || loaded || error) && <ReportView />}
        </Box>
    </Box>;
}
