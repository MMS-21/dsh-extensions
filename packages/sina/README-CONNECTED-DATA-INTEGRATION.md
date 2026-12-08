# Sina Connected Data integration map

Reference checkout: Microsoft Data Formulator at `5477f0e236426dc8f74a498ec400414fba7fbc0f`. The existing Sina renderer uses the separately approved upstream bundle, so bring behaviors across its adapter boundary without replacing the entire renderer or host.

| Layer | Reference | DSH/Sina integration |
| --- | --- | --- |
| Configuration and lifecycle | UnifiedDataUploadDialog, DBTableManager, ConnectorFormCard, DataConnector, ExternalDataLoader | Serve connector definitions and workspace-owned instances through the approved adapter. Render fields from definitions. PostgreSQL refers to a locally configured libpq service. |
| Catalog | DataSourceSidebar, CatalogTree, VirtualizedCatalogTree, workspace catalog cache | Store only bounded metadata in the workspace journal. Load cached results before a live refresh. Group PostgreSQL tables by schema. A paged/virtualized sidebar is needed for larger connector catalogs. |
| Preview | ConnectorTablePreview, TablePreviewRow, MultiTablePreview | Return a bounded sample and column types. Label the PostgreSQL catalog estimate. Keep preview separate from the import action and from the existing saved-dataset preview. |
| Ingestion | tables routes, workspace manager, data operations | Keep Sina immutable workspace versions and content hashing. Share one ingestion contract between connectors while retaining existing upload and agent datasets. Persist source identity and import options before enabling refresh or plan replay. |
| Agent | DataLoadingChat, LoadPlanCard, DataOperationCard, data-loading skill | Add workspace-bound metadata discovery and bounded probes first. Map proposals to typed Sina tool results. Revalidate the selected connector and source on user approval before importing. |
| Credentials | Data Formulator token store and vault | Use DSH's host credential service only after confirming the installed host provides a connection-scoped API and delete lifecycle. Service-name connectors defer credential handling to libpq. Secrets stay out of the Sina journal and agent results. |

Implementation order: connector definitions and saved instances, catalog and read-only previews, provenance and import lifecycle, additional drivers, agent discovery and approved multi-table plans. The first slice reuses psql, MUI, the existing workspace journal and dataset store. No new runtime dependency is required.

Security boundaries: resolve instance IDs in the current workspace. Use locally configured service aliases, quoted database identifiers, read-only transactions and bounded result envelopes. Keep arbitrary URL or host entry disabled until destination and network policies are available. The generic DSH fetch transport needs independently verified invocation and workspace authorization before credentials or connector actions are exposed to model tools or remote clients.

Validation references: upstream backend connector framework, vault and catalog cache tests and frontend DataSourceSidebar and LoadPlanCard tests. Sina should verify each connector with a real read-only fixture and test preview/import separation, cross-workspace lookup rejection and persisted connection lifecycle.
