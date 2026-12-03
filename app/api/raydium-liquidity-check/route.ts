import { NextResponse } from "next/server";
import { PublicKey } from "@solana/web3.js";
import * as RaydiumSdk from "@raydium-io/raydium-sdk-v2";

export const runtime = "nodejs";

const CPMM_PROGRAM =
  RaydiumSdk.DEVNET_PROGRAM_ID.CREATE_CPMM_POOL_PROGRAM;

const LOCK_PROGRAM =
  RaydiumSdk.DEVNET_PROGRAM_ID.LOCK_CPMM_PROGRAM;

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const mintAddress = searchParams.get("mint");

    if (!mintAddress) {
      return NextResponse.json(
        { success: false, error: "Tokenadres ontbreekt." },
        { status: 400 }
      );
    }

    const mint = new PublicKey(mintAddress);

    const api = new RaydiumSdk.Api({
      cluster: "devnet",
      timeout: 15000,
      urlConfigs: RaydiumSdk.DEV_API_URLS,
    });

    const result = await api.fetchPoolByMints({
      mint1: mint.toBase58(),
    });

    const pools = result.data.filter(
      (pool) =>
        pool.programId === CPMM_PROGRAM.toBase58() &&
        "lpMint" in pool &&
        "config" in pool
    );

    if (pools.length === 0) {
      return NextResponse.json({
        success: true,
        network: "Solana Devnet",
        mint: mint.toBase58(),
        poolFound: false,
        liquidityLocked: false,
        status: "NO_POOL",
        message: "Geen Raydium CPMM-liquiditeitspool gevonden.",
        transactionsSent: false,
      });
    }

    const checks = await Promise.all(
      pools.map(async (pool) => {
        const lpMint = (pool as { lpMint: { address: string } }).lpMint.address;

        const lockPda = RaydiumSdk.getCpLockPda(
          LOCK_PROGRAM,
          new PublicKey(lpMint)
        );

        try {
          const lockInfo = await api.fetchCpmmLockInfo(
            lockPda.publicKey
          );

          return {
            poolAddress: pool.id,
            lpMint,
            lockAddress: lockPda.publicKey.toBase58(),
            lockRecordFound: Boolean(lockInfo),
            permanentLockVerified: false,
            status: "LOCK_RECORD_FOUND_BUT_PERMANENCE_UNVERIFIED",
          };
        } catch {
          return {
            poolAddress: pool.id,
            lpMint,
            lockAddress: lockPda.publicKey.toBase58(),
            lockRecordFound: false,
            permanentLockVerified: false,
            status: "LOCK_NOT_VERIFIED",
          };
        }
      })
    );

    return NextResponse.json({
      success: true,
      network: "Solana Devnet",
      mint: mint.toBase58(),
      poolFound: true,
      pools: checks,
      liquidityLocked: false,
      permanentLockVerified: false,
      transactionsSent: false,
      message:
        "Pool gevonden. Permanente vergrendeling is nog niet onafhankelijk bewezen.",
    });
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        status: "CHECK_UNAVAILABLE",
        error: error instanceof Error ? error.message : String(error),
        transactionsSent: false,
      },
      { status: 500 }
    );
  }
}
