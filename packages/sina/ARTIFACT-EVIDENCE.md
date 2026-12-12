# Use saved Sina artifacts as evidence

This workflow works from a Sina chat in the same DSH workspace, without using the context picker. It does not open another conversation or grant new thread permissions.

1. Give Sina the saved `report-…` or `chart-…` ID. If you only know the title, ask it to list saved reports or charts in the active workspace and confirm the correct match.
2. Read the report with `sina_read_report`. Cite the report ID and its source session, and follow its `chartIds` to verify claims against the associated chart data. An editable report can return its latest saved HTML rather than the original Markdown; distinguish current report text from the chart's pinned data.
3. Read each chart with `sina_read_chart`. Cite its chart ID and `artifact.dataset.version`. Compare the data preview with the chart spec: preview rows are source values, not necessarily the plotted values after filters or aggregation. The read returns at most 50 rows. Do not calculate totals or rates from a partial preview; ask Sina to inspect or aggregate the exact dataset version first.
4. If only an explorer link or a message about opening it exists, say the figures are not yet verified. A dashboard link is not evidence of its values. Dashboard extraction is outside this workflow.

Example prompt: “Read these exact saved report and chart IDs in this workspace. Compare the findings only where the measures are comparable. Cite the report IDs, chart IDs, and dataset versions. If the churn figures aren't in the saved artifacts, tell me which evidence is missing.”

New reports persist the owning workspace ID. Older reports use the host registry to establish unique ownership of their source session; when that can't be established, Sina doesn't return the report. Permission checks are independent of whether two workspace registrations happen to use the same directory.
