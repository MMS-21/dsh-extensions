# SQL validation copied from Microsoft Data Formulator (MIT).
# Copyright (c) Microsoft Corporation.
import json
import sys
from typing import Any

import duckdb

MAX_SQL_CHARS = 20_000
MAX_PARAMS = 100

def _walk(node: Any, visit) -> None:
    if isinstance(node, dict):
        visit(node)
        for value in node.values():
            _walk(value, visit)
    elif isinstance(node, list):
        for value in node:
            _walk(value, visit)


def validate_app_sql(sql: Any, tables: list[str]) -> str:
    """Check app SQL reads only the declared tables; return it without a trailing semicolon."""
    if not isinstance(sql, str) or not sql.strip():
        raise ValueError("sql must be a non-empty SELECT statement")
    if len(sql) > MAX_SQL_CHARS:
        raise ValueError(f"sql must be at most {MAX_SQL_CHARS:,} characters")
    try:
        statements = duckdb.extract_statements(sql)
    except duckdb.Error as error:
        raise ValueError(f"SQL syntax error: {error}") from error
    if len(statements) != 1 or statements[0].type != duckdb.StatementType.SELECT:
        raise ValueError("Apps can run exactly one SELECT statement")
    serialized = duckdb.connect(":memory:").execute("SELECT json_serialize_sql(?)", [sql]).fetchone()[0]
    tree = json.loads(serialized)
    if tree.get("error"):
        raise ValueError(f"SQL could not be checked: {tree.get('error_message', 'unknown error')}")

    ctes: set[str] = set()
    references: list[dict[str, Any]] = []
    functions: list[str] = []

    def visit(node: dict[str, Any]) -> None:
        if isinstance(node.get("cte_map"), dict):
            ctes.update(str(entry.get("key", "")).lower() for entry in node["cte_map"].get("map", []))
        if node.get("type") == "BASE_TABLE":
            references.append(node)
        elif node.get("type") == "TABLE_FUNCTION":
            function = node.get("function") or {}
            functions.append(str(function.get("function_name") or "table function"))

    _walk(tree, visit)
    if functions:
        names = sorted(set(functions))
        hint = "; to split a list column, use unnest(...) in the SELECT list instead" if "unnest" in names else ""
        raise ValueError(f"Apps cannot call table functions ({', '.join(names)}) in FROM; query the declared tables by name{hint}")
    declared = {name.lower() for name in tables}
    for reference in references:
        name = str(reference.get("table_name", ""))
        if reference.get("catalog_name") or reference.get("schema_name"):
            raise ValueError(f"Refer to tables by name only, not {reference.get('schema_name')}.{name}")
        if name.lower() not in declared and name.lower() not in ctes:
            raise ValueError(f"Table {name!r} is not declared in the app manifest. Declared: {', '.join(tables) or 'none'}")
    return sql.strip().rstrip(";").strip()


def _scalar_params(params: Any) -> list[Any]:
    if params is None:
        return []
    if not isinstance(params, list) or len(params) > MAX_PARAMS:
        raise ValueError(f"params must be a list of at most {MAX_PARAMS} values")
    for value in params:
        if value is not None and not isinstance(value, (str, int, float, bool)):
            raise ValueError("params must be strings, numbers, booleans, or null")
    return params



def run(request):
    table = request["table"]
    sql = validate_app_sql(request["sql"], [table])
    params = _scalar_params(request.get("params"))
    limit = request["limit"]
    columns = request["columns"]
    data = request["rows"]
    with duckdb.connect(":memory:", config={
        "enable_external_access": "false",
        "autoinstall_known_extensions": "false",
        "autoload_known_extensions": "false",
        "memory_limit": "128MB",
        "threads": "1",
    }) as conn:
        conn.execute("SET lock_configuration = true")
        def identifier(name):
            return '"' + name.replace('"', '""') + '"'
        fields = ", ".join(identifier(field["name"]) + " " + {
            "number": "DOUBLE", "integer": "BIGINT", "boolean": "BOOLEAN"
        }.get(field["type"], "VARCHAR") for field in columns)
        conn.execute("CREATE TABLE " + identifier(table) + " (" + fields + ")")
        for start in range(0, len(data), 1000):
            batch = data[start:start + 1000]
            marks = "(" + ",".join(["?"] * len(columns)) + ")"
            conn.execute("INSERT INTO " + identifier(table) + " VALUES " + ",".join([marks] * len(batch)),
                         [cell for row in batch for cell in row])
        cursor = conn.execute("SELECT * FROM (" + sql + ") AS app_query LIMIT " + str(limit + 1), params)
        names = [column[0] for column in cursor.description]
        rows = cursor.fetchall()
        return {"rows": [dict(zip(names, row)) for row in rows[:limit]], "truncated": len(rows) > limit}


try:
    print(json.dumps(run(json.load(sys.stdin)), default=str, allow_nan=False))
except Exception as error:
    print(json.dumps({"error": str(error).splitlines()[0]}))
