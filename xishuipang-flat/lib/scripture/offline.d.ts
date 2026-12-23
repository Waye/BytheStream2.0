export function valid(bytes: Uint8Array): boolean
export function keys(): Promise<string[]>
export function read(id: string): Promise<Blob|undefined>
export function save(id: string, data: Blob): Promise<void>
export function download(id: string, url: string, signal?: AbortSignal): Promise<void>
export function remove(id: string): Promise<void>
