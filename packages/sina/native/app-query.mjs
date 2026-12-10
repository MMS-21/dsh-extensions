// DF.query uses select_fields as group keys when aggregates are present.
export function prepareAppRows(data, query) {
  const indexes = new Map(data.schema.map(({ name }, index) => [name, index]));
  const indexOf = name => {
    if (!indexes.has(name)) throw new Error('Unknown app query column.');
    return indexes.get(name);
  };
  const filters = query.filters ?? [];
  const aggregates = query.aggregate_fields_and_functions ?? [];
  if (!Array.isArray(filters) || filters.length > 50 || !Array.isArray(aggregates) || aggregates.length > 50 ||
      (query.search != null && (typeof query.search !== 'string' || query.search.length > 200)))
    throw new Error('Invalid app filters or aggregates.');
  const matches = filters.map(filter => {
    const index = indexOf(filter?.field);
    if (filter.op === 'in' && Array.isArray(filter.values) && filter.values.length <= 1000) {
      const values = new Set(filter.values);
      return row => values.has(row[index]);
    }
    if (filter.op === 'range') return row => {
      const value = row[index];
      return value == null ? filter.include_nulls === true :
        (filter.min == null || value >= filter.min) && (filter.max == null || value <= filter.max);
    };
    if (filter.op === 'contains' && typeof filter.value === 'string') {
      const needle = filter.value.toLowerCase();
      return row => String(row[index] ?? '').toLowerCase().includes(needle);
    }
    throw new Error('Invalid app filter.');
  });
  const search = query.search?.toLowerCase();
  if (search) matches.push(row => row.some(value => String(value ?? '').toLowerCase().includes(search)));
  const rows = matches.length ? data.rows.filter(row => matches.every(match => match(row))) : data.rows;
  if (!aggregates.length) return { rows, names: [...indexes.keys()] };

  const selected = query.select_fields ?? [];
  if (!Array.isArray(selected) || selected.length > indexes.size) throw new Error('Invalid app query columns.');
  const groupIndexes = selected.map(indexOf);
  const operations = aggregates.map(entry => {
    if (!Array.isArray(entry) || entry.length !== 2) throw new Error('Invalid app aggregate.');
    const [field, op] = entry;
    if (!['count', 'min', 'max', 'sum', 'avg'].includes(op)) throw new Error('Invalid app aggregate.');
    const index = field === null && op === 'count' ? null : indexOf(field);
    return { index, op, name: op === 'count' ? '_count' : field + '_' + op };
  });
  const groups = new Map();
  if (!groupIndexes.length) groups.set('[]', { keys: [], rows: [] });
  for (const row of rows) {
    const keys = groupIndexes.map(index => row[index]);
    const key = JSON.stringify(keys);
    if (!groups.has(key)) groups.set(key, { keys, rows: [] });
    groups.get(key).rows.push(row);
  }
  return {
    names: [...selected, ...operations.map(({ name }) => name)],
    rows: Array.from(groups.values(), group => [...group.keys, ...operations.map(({ index, op }) => {
      if (index === null) return group.rows.length;
      const values = group.rows.map(row => row[index]).filter(value => value != null);
      if (op === 'count') return values.length;
      if (!values.length) return null;
      if (op === 'min') return values.reduce((a, b) => b < a ? b : a);
      if (op === 'max') return values.reduce((a, b) => b > a ? b : a);
      if (values.some(value => typeof value !== 'number')) throw new Error('App sum and average require a numeric column.');
      const sum = values.reduce((total, value) => total + value, 0);
      return op === 'sum' ? sum : sum / values.length;
    })]),
  };
}
