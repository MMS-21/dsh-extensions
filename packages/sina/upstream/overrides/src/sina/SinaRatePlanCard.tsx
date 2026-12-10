import React from 'react';
import { radius } from '../app/tokens';
import { Alert, Box, Button, Card, Typography } from '@mui/material';
import { apiRequest } from '../app/apiClient';

type Result = {name:string; excluded:number; rows:{band:string;matches:number;total:number;rate_pct:number|null}[]};
type SavedPlan = {title:string;datasetName:string;groupColumn:string;outcomeColumn:string;matchValue:string;upperBounds:number[]};

export function SinaRatePlanCard({id,sessionId}:{id:string;sessionId:string}) {
    const [plan,setPlan]=React.useState<SavedPlan>();
    const [receipt,setReceipt]=React.useState<Result|null>(null);
    const [error,setError]=React.useState('');
    const [busy,setBusy]=React.useState(false);
    const pending=React.useRef(false);
    const request=React.useCallback(async <T,>(action:string) => {
        const {data}=await apiRequest<T>('/api/sina-native/rate-plan',{
            method:'POST',headers:{'Content-Type':'application/json','X-Sina-View-Id':sessionId},
            body:JSON.stringify({id,action}),
        });
        return data;
    },[id,sessionId]);
    React.useEffect(()=>{
        let active=true;
        request<{plan:SavedPlan;receipt:Result|null}>('read').then(data=>{
            if(active){setPlan(data.plan);setReceipt(data.receipt);}
        }).catch(failure=>{if(active)setError(String(failure?.message||failure));});
        return ()=>{active=false;};
    },[request]);
    const approve=async()=>{
        if(pending.current)return;
        pending.current=true;setBusy(true);setError('');
        try{setReceipt(await request<Result>('approve'));}
        catch(failure){setError(String((failure as Error)?.message||failure));}
        finally{pending.current=false;setBusy(false);}
    };
    return <Card variant="outlined" onClick={event=>event.stopPropagation()} sx={{p:1,mt:0.5,borderRadius:radius.sm}}>
        <Typography variant="subtitle2">{plan?.title||'Calculation plan'}</Typography>
        {error&&<Alert severity="error">{error}</Alert>}
        {plan&&<>
            <Typography variant="body2">{plan.datasetName} · {plan.groupColumn} bands ending at {plan.upperBounds.join(', ')}, then above {plan.upperBounds.at(-1)}.</Typography>
            <Typography variant="body2">Rate = rows where {plan.outcomeColumn} equals “{plan.matchValue}” ÷ rows with a recorded outcome in each band × 100.</Typography>
            {!receipt&&<Button size="small" variant="contained" disabled={busy} onClick={()=>void approve()} sx={{mt:1}}>
                {busy?'Calculating…':'Approve and calculate'}
            </Button>}
        </>}
        {receipt&&<>
            <Typography variant="body2" color="success.main">Saved “{receipt.name}” under Calculated tables.</Typography>
            {receipt.excluded>0&&<Typography variant="caption">{receipt.excluded} rows excluded due to missing group or outcome.</Typography>}
            <Box component="table" sx={{textAlign:'left',fontSize:12,borderSpacing:'6px 2px'}}>
                <thead><tr><th>Band</th><th>Matches</th><th>Total</th><th>Rate</th></tr></thead>
                <tbody>{receipt.rows.map(row=><tr key={row.band}><td>{row.band}</td><td>{row.matches}</td><td>{row.total}</td>
                    <td>{row.rate_pct===null?'—':`${row.rate_pct}%`}</td></tr>)}</tbody>
            </Box>
        </>}
    </Card>;
}
