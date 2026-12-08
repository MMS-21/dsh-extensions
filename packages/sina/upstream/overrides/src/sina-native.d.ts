declare module '@sina/spatial-thread-layout' {
    export function arrangeSpatialThreads(items: readonly { id: string; parentId?: string }[]): Record<string, { x: number; y: number }>;
    export function clampSpatialZoom(value: number): number;
    export function semanticZoomLevel(value: number): 'overview' | 'compact' | 'full';
}

declare module '@sina/dsh-formulator-projection' {
    import type { Chart, DictTable, FileNode, TextTurn } from './components/ComponentType';
    import type { dfActions, GeneratedReport } from './app/dfSlice';

    type Anchor = { sessionId: string; seq: number; kind: string; nodeId: string; viewNodeId: string; artifactId?: string; role?: string; start?: number; end?: number; referenceEligibility?: string; forkEligibility?: string };
    type Projection = {
        textTurns: TextTurn[];
        tables: (DictTable & { virtual: { tableId: string; rowCount: number }; rows: unknown[]; nativeDatasetVersion?: string })[];
        charts: Chart[];
        reports: GeneratedReport[];
        apps: FileNode[];
        eventAnchors?: Anchor[];
        branchAnchors?: { sessionId: string; source: Anchor }[];
    };

    export function nativeEventAnchorId(anchor: { sessionId?: string; seq: number }): string;
    export function resolveNativeAnchorFocus(
        anchor: { viewNodeId?: string; kind?: string; artifactId?: string },
        options?: { tableId?: string; nodeIds?: string[]; chartIds?: string[]; tableIds?: string[] }
    ): NonNullable<Parameters<typeof dfActions.setFocused>[0]> | null;
    export function projectConversationForView(
        sessions: readonly { sessionId: string; records: unknown[]; parentSessionId?: string; atSeq?: number }[],
        sessionId: string,
        options?: { v2?: boolean; exposeBranchEvents?: boolean; historyWarnings?: readonly { code: string; sessionId: string }[] }
    ): { native: { charts: { id: string; createdAt: number; artifact?: { dataset?: { version?: string } } }[] }; view: Projection };
}
