// Orca 模板没有附带 Node 类型，只声明用到的只读接口。
declare module 'node:fs/promises' {
  type Stats = { size: number, mtimeMs: number, isFile(): boolean }
  export function lstat(path: string): Promise<Stats>
  export function readdir(path: string, opts: { withFileTypes: true }): Promise<{
    name: string, isDirectory(): boolean, isFile(): boolean
  }[]>
  export function open(path: string, mode: 'r'): Promise<{
    read(buffer: Uint8Array): Promise<{ bytesRead: number }>
    close(): Promise<void>
  }>
}
declare module 'node:os' {
  export function homedir(): string
}
declare module 'node:path' {
  export function join(...parts: string[]): string
  export function isAbsolute(path: string): boolean
}
declare module 'node:buffer' {
  type Bytes = Uint8Array & {
    indexOf(value: string | number, start?: number): number
    toString(encoding: 'utf8', start: number, end: number): string
  }
  export const Buffer: { alloc(size: number): Bytes }
}
