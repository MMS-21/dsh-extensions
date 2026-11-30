// Sina native integration boundary. Upstream presentation stays unchanged.
// Native mounts install a DSH-owned transport instead of silently using Flask.
export type SinaTransport = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;
let nativeTransport: SinaTransport | undefined;
let nativeTransportUsers = 0;

export function installSinaTransport(transport: SinaTransport): () => void {
    if (nativeTransport && nativeTransport !== transport) throw new Error('A different native Sina transport is already installed.');
    nativeTransport = transport;
    nativeTransportUsers += 1;
    let removed = false;
    return () => {
        if (removed) return;
        removed = true;
        nativeTransportUsers -= 1;
        if (nativeTransportUsers === 0 && nativeTransport === transport) nativeTransport = undefined;
    };
}

export function currentSinaTransport(): SinaTransport | undefined { return nativeTransport; }
