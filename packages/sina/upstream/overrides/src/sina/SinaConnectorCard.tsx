// Copyright (c) Microsoft Corporation.
// Licensed under the MIT License.
import React from 'react';
import { radius } from '../app/tokens';
import { Alert, Box, Button, Card, TextField, Typography } from '@mui/material';
import { apiRequest } from '../app/apiClient';

type Connection = {name:string};
type Proposal = {name:string;connection:Connection|null;definition:{
    label:string; auth:string; fields:{name:string;label:string;required:boolean;pattern:string}[];
}};

export function SinaConnectorCard({id,sessionId}:{id:string;sessionId:string}) {
    const [proposal,setProposal]=React.useState<Proposal>();
    const [name,setName]=React.useState('');
    const [config,setConfig]=React.useState<Record<string,string>>({});
    const [error,setError]=React.useState('');
    const [busy,setBusy]=React.useState(false);
    const pending=React.useRef(false);
    const request=React.useCallback(async <T,>(body:object)=>{
        const {data}=await apiRequest<T>('/api/sina-native/connection-proposal',{
            method:'POST',headers:{'Content-Type':'application/json','X-Sina-View-Id':sessionId},
            body:JSON.stringify({...body,id}),
        });
        return data;
    },[id,sessionId]);
    React.useEffect(()=>{
        let active=true;
        request<Proposal>({action:'read'}).then(data=>{
            if(active){setProposal(data);setName(data.name);}
        }).catch(failure=>{if(active)setError(String(failure?.message||failure));});
        return ()=>{active=false;};
    },[request]);
    const confirm=async()=>{
        if(!proposal||pending.current||proposal.connection)return;
        pending.current=true;setBusy(true);setError('');
        try{
            const connection=await request<Connection>({action:'confirm',name,config});
            setProposal({...proposal,connection});
            setConfig({});
        }catch(failure){setError(String((failure as Error)?.message||failure));}
        finally{pending.current=false;setBusy(false);}
    };
    const def=proposal?.definition;
    return <Card variant="outlined" onClick={event=>event.stopPropagation()} sx={{p:1,mt:0.5,borderRadius:radius.sm}}>
        <Typography variant="subtitle2">{def?.label || 'Connection proposal'}</Typography>
        {error&&<Alert severity="error" sx={{mt:0.5}}>{error}</Alert>}
        {proposal?.connection
            ? <Typography variant="body2" color="success.main">Connected “{proposal.connection.name}”. Open Connected data → Connections to browse its catalog.</Typography>
            : def&&<Box component="form" sx={{display:'grid',gap:1,mt:0.75}}
                onSubmit={event=>{event.preventDefault();void confirm();}}>
                <Typography variant="caption" color="text.secondary">{def.auth}</Typography>
                <TextField size="small" label="Connection name" required value={name} disabled={busy}
                    onChange={event=>setName(event.target.value)} slotProps={{htmlInput:{maxLength:80}}} />
                {def.fields.map(field=><TextField key={field.name} size="small" label={field.label} required={field.required}
                    value={config[field.name]||''} disabled={busy} slotProps={{htmlInput:{pattern:field.pattern}}}
                    onChange={event=>setConfig({...config,[field.name]:event.target.value})} />)}
                <Button type="submit" size="small" variant="contained" disabled={busy||!name.trim()}>
                    {busy?'Validating…':'Confirm connection'}
                </Button>
            </Box>}
    </Card>;
}
