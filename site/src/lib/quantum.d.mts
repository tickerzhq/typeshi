export type Source = { id: string; who: string; date: string; title: string; where: string; href: string; says: string };
export const SOURCES: Source[];
export const PROVIDERS: Record<"btc" | "eth", { name: string; href: string; terms: string }>;
export type Kind = "p2pk" | "p2pkh" | "p2sh" | "p2wpkh" | "p2wsh" | "p2tr" | "eth";
export type Classified = { chain: "btc" | "eth"; kind: Kind; label: string; input: string };
export function decodeSegwit(addr: string): { version: number; program: number[] } | null;
export function decodeBase58Check(addr: string): Promise<{ version: number; hash: number[] } | null>;
export function classify(raw: string): Promise<Classified | { error: string }>;
export function p2pkScripthash(pubkeyHex: string): Promise<string>;
export function lookup(c: Classified): Promise<{ url: string; init: RequestInit }>;
export type Facts =
  | { sent: number; contract: boolean; delegated: boolean }
  | { spent: number; received: number; balanceSats: number };
export function facts(c: Classified, json: unknown): Facts;
export function verdict(
  c: Classified,
  f: Facts,
): { tier: "exposed" | "hidden" | "unused" | "no-key"; headline: string; why: string; steps: string[] };
