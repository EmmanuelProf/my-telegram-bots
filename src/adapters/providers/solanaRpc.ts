import { z } from "zod";
import type { SolanaAccountInfo, SolanaAccountKind } from "../../domain/entities";
import { retry } from "../../utils/retry";

const SYSTEM_PROGRAM = "11111111111111111111111111111111";
const BPF_LOADER_UPGRADEABLE = "BPFLoaderUpgradeab1e11111111111111111111111";
const TOKEN_PROGRAM = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
const TOKEN_2022_PROGRAM = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

const AccountInfoSchema = z.object({
  result: z.object({
    value: z.object({
      executable: z.boolean(),
      lamports: z.number(),
      owner: z.string(),
      data: z.union([
        z.array(z.string()),
        z.object({
          program: z.string().optional(),
          parsed: z.object({
            type: z.string().optional(),
            info: z.record(z.unknown()).optional()
          }).optional()
        }).passthrough()
      ])
    }).nullable()
  }).optional(),
  error: z.unknown().optional()
});

export class SolanaRpcProvider {
  readonly name = "Solana RPC";

  constructor(private readonly rpcUrl: string) {}

  async getAccountInfo(address: string): Promise<SolanaAccountInfo> {
    const response = await retry(async () => fetch(this.rpcUrl, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        jsonrpc: "2.0",
        id: "pattern-alpha-scan",
        method: "getAccountInfo",
        params: [address, { encoding: "jsonParsed", commitment: "confirmed" }]
      })
    }));
    if (!response.ok) throw new Error(`Solana RPC ${response.status}`);
    const parsed = AccountInfoSchema.safeParse(await response.json<unknown>());
    if (!parsed.success || !parsed.data.result?.value) {
      return { address, kind: "not_found", source: this.name };
    }
    const account = parsed.data.result.value;
    return {
      address,
      kind: classifySolanaAccount(account.owner, account.executable, account.data),
      owner: account.owner,
      executable: account.executable,
      lamports: account.lamports,
      tokenSymbol: parsedTokenSymbol(account.data),
      source: this.name
    };
  }
}

function classifySolanaAccount(owner: string, executable: boolean, data: unknown): SolanaAccountKind {
  if (executable || owner === BPF_LOADER_UPGRADEABLE) return "program";
  if (owner === SYSTEM_PROGRAM) return "wallet";
  if (owner === TOKEN_PROGRAM || owner === TOKEN_2022_PROGRAM) {
    const parsedType = parsedAccountType(data);
    if (parsedType === "mint") return "token_mint";
    if (parsedType === "account") return "token_account";
    return "token_mint";
  }
  return "unknown";
}

function parsedAccountType(data: unknown): string | undefined {
  if (!data || Array.isArray(data) || typeof data !== "object") return undefined;
  const parsed = (data as { parsed?: { type?: string } }).parsed;
  return parsed?.type;
}

function parsedTokenSymbol(data: unknown): string | undefined {
  if (!data || Array.isArray(data) || typeof data !== "object") return undefined;
  const info = (data as { parsed?: { info?: { extensions?: Array<{ extension?: string; state?: { symbol?: string } }> } } }).parsed?.info;
  return info?.extensions?.find((extension) => extension.extension === "tokenMetadata")?.state?.symbol;
}
