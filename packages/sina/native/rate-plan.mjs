import { createHash } from 'node:crypto';

export function createRatePlans({store,journal}) {
  const runs = new Map();
  return {
    async propose(sessionId, {version,title,groupColumn,outcomeColumn,matchValue,upperBounds}) {
      if (!sessionId || typeof title !== 'string' || !title.trim() || title.length > 100 ||
          typeof matchValue !== 'string' || !matchValue || matchValue.length > 100 ||
          !Array.isArray(upperBounds) || !upperBounds.length || upperBounds.length > 8 ||
          upperBounds.some((value,i) => !Number.isSafeInteger(value) || value < 0 || (i && value <= upperBounds[i-1])))
        throw new Error('Supply a title, a matching outcome and increasing nonnegative integer band limits.');
      const dataset = await store.readDataset(version);
      if (!dataset.schema.some(field => field.name === groupColumn && field.type === 'number') ||
          !dataset.schema.some(field => field.name === outcomeColumn))
        throw new Error('Select a numeric grouping column and an existing outcome column.');
      const spec = {version,title:title.trim(),groupColumn,outcomeColumn,matchValue,upperBounds};
      const id = 'rate-plan-' + createHash('sha256').update(JSON.stringify([sessionId,spec])).digest('hex');
      await journal.put({id,sessionId,datasetName:dataset.name,...spec});
      return {ratePlan:{id}};
    },
    async dispatch(sessionId,{id,action}={}) {
      if (typeof id !== 'string' || !/^rate-plan-[a-f0-9]{64}$/.test(id) || !sessionId) throw new Error('Invalid calculation plan.');
      const plan = await journal.get(id);
      if (!plan || plan.sessionId !== sessionId) throw new Error('This calculation plan belongs to another Sina chat.');
      const receiptId = 'result-' + id;
      if (action === 'read') return {plan,receipt:(await journal.get(receiptId))?.receipt ?? null};
      if (action !== 'approve') throw new Error('Unknown calculation action.');
      if (runs.has(id)) return runs.get(id);
      const pending = (async () => {
        const saved = await journal.get(receiptId);
        if (saved) return saved.receipt;
        const dataset = await store.readDataset(plan.version);
        const group = dataset.schema.findIndex(field => field.name === plan.groupColumn);
        const outcome = dataset.schema.findIndex(field => field.name === plan.outcomeColumn);
        const rows = Array.from({length:plan.upperBounds.length+1},(_,i) => ({
          band:i===0 ? `≤ ${plan.upperBounds[0]}` : i===plan.upperBounds.length ? `> ${plan.upperBounds[i-1]}` :
            `> ${plan.upperBounds[i-1]} to ${plan.upperBounds[i]}`,
          matches:0,total:0,rate_pct:null,
        }));
        let excluded = 0;
        for (const row of dataset.rows) {
          if (typeof row[group] !== 'number' || row[outcome] == null || row[outcome] === '') { excluded++; continue; }
          const index = plan.upperBounds.findIndex(bound => row[group] <= bound);
          const band = rows[index < 0 ? rows.length-1 : index];
          band.total++;
          if (String(row[outcome]) === plan.matchValue) band.matches++;
        }
        for (const band of rows) if (band.total) band.rate_pct = Math.round(10000 * band.matches / band.total) / 100;
        const name = `rate_${plan.title.replace(/[^A-Za-z0-9]+/g, '_').slice(0, 55)}_${id.slice(-12)}`;
        const result = await store.createData({tableName:name,rows,inputVersions:[plan.version]});
        const receipt = {name,version:result.version,rows,excluded};
        await journal.put({id:receiptId,receipt});
        return receipt;
      })();
      runs.set(id,pending);
      try { return await pending; }
      finally { runs.delete(id); }
    },
  };
}
