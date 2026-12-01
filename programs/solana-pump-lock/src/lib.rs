
use anchor_lang::prelude::*;
use anchor_lang::solana_program::program_option::COption;
use anchor_spl::token::{
    self, Mint, SetAuthority, Token, TokenAccount, TransferChecked,
};
use anchor_spl::token::spl_token::instruction::AuthorityType;

declare_id!("yxbkrdQPNfjyY4GWq9nRXicGB9kNdXwyZCCFAyQeCqv");

const LOCK_DURATION_SECONDS: i64 = 365 * 24 * 60 * 60;
const LOCK_STATE_SPACE: usize = 8 + 32 + 32 + 32 + 8 + 8 + 1 + 1;

#[program]
pub mod solana_pump_lock {
    use super::*;

    pub fn create_lock(ctx: Context<CreateLock>, amount: u64) -> Result<()> {
        let clock = Clock::get()?;
        let mint = &ctx.accounts.mint;
        let maker_key = ctx.accounts.maker.key();

        require!(amount > 0, LockError::InvalidAmount);

        require!(
            mint.mint_authority == COption::Some(maker_key),
            LockError::InvalidMintAuthority
        );

        require!(
            mint.freeze_authority == COption::Some(maker_key),
            LockError::InvalidFreezeAuthority
        );

        require!(mint.supply > 0, LockError::InvalidSupply);
        require!(mint.supply % 10 == 0, LockError::InvalidSupply);
        require!(amount == mint.supply / 10, LockError::InvalidLockAmount);

        require!(
            ctx.accounts.maker_tokens.amount >= amount,
            LockError::InsufficientTokens
        );

        let unlock_at = clock
            .unix_timestamp
            .checked_add(LOCK_DURATION_SECONDS)
            .ok_or(LockError::TimestampOverflow)?;

        let lock = &mut ctx.accounts.lock;
        lock.maker = maker_key;
        lock.mint = mint.key();
        lock.vault = ctx.accounts.vault.key();
        lock.amount = amount;
        lock.unlock_at = unlock_at;
        lock.authority_bump = ctx.bumps.vault_authority;
        lock.withdrawn = false;

        // Move the maker's 10% allocation into the protected vault.
        let transfer_accounts = TransferChecked {
            from: ctx.accounts.maker_tokens.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.vault.to_account_info(),
            authority: ctx.accounts.maker.to_account_info(),
        };

        token::transfer_checked(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                transfer_accounts,
            ),
            amount,
            mint.decimals,
        )?;

        // Revoke mint authority permanently.
        let mint_authority_accounts = SetAuthority {
            account_or_mint: ctx.accounts.mint.to_account_info(),
            current_authority: ctx.accounts.maker.to_account_info(),
        };

        token::set_authority(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                mint_authority_accounts,
            ),
            AuthorityType::MintTokens,
            None,
        )?;

        // Revoke freeze authority permanently.
        let freeze_authority_accounts = SetAuthority {
            account_or_mint: ctx.accounts.mint.to_account_info(),
            current_authority: ctx.accounts.maker.to_account_info(),
        };

        token::set_authority(
            CpiContext::new(
                ctx.accounts.token_program.key(),
                freeze_authority_accounts,
            ),
            AuthorityType::FreezeAccount,
            None,
        )?;

        emit!(LockCreated {
            maker: maker_key,
            mint: mint.key(),
            amount,
            unlock_at,
        });

        Ok(())
    }

    pub fn withdraw(ctx: Context<Withdraw>) -> Result<()> {
        let clock = Clock::get()?;
        let lock = &ctx.accounts.lock;

        require!(!lock.withdrawn, LockError::AlreadyWithdrawn);

        require!(
            clock.unix_timestamp >= lock.unlock_at,
            LockError::TokensStillLocked
        );

        require!(lock.amount > 0, LockError::InvalidAmount);

        let amount = lock.amount;
        let decimals = ctx.accounts.mint.decimals;
        let lock_key = lock.key();
        let bump = [lock.authority_bump];

        let signer_seeds: &[&[u8]] = &[
            b"vault-authority",
            lock_key.as_ref(),
            &bump,
        ];

        let signer = &[signer_seeds];

        let transfer_accounts = TransferChecked {
            from: ctx.accounts.vault.to_account_info(),
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.maker_tokens.to_account_info(),
            authority: ctx.accounts.vault_authority.to_account_info(),
        };

        token::transfer_checked(
            CpiContext::new_with_signer(
                ctx.accounts.token_program.key(),
                transfer_accounts,
                signer,
            ),
            amount,
            decimals,
        )?;

        let lock = &mut ctx.accounts.lock;
        lock.withdrawn = true;
        lock.amount = 0;

        emit!(LockWithdrawn {
            maker: ctx.accounts.maker.key(),
            mint: ctx.accounts.mint.key(),
            amount,
        });

        Ok(())
    }
}

#[derive(Accounts)]
pub struct CreateLock<'info> {
    #[account(mut)]
    pub maker: Signer<'info>,

    #[account(mut)]
    pub mint: Account<'info, Mint>,

    #[account(
        mut,
        constraint = maker_tokens.owner == maker.key(),
        constraint = maker_tokens.mint == mint.key()
    )]
    pub maker_tokens: Account<'info, TokenAccount>,

    #[account(
        init,
        payer = maker,
        space = LOCK_STATE_SPACE,
        seeds = [b"lock", mint.key().as_ref()],
        bump
    )]
    pub lock: Account<'info, LockState>,

    /// CHECK: This is a PDA used only as the vault authority.
    #[account(
        seeds = [b"vault-authority", lock.key().as_ref()],
        bump
    )]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        init,
        payer = maker,
        seeds = [b"vault", lock.key().as_ref()],
        bump,
        token::mint = mint,
        token::authority = vault_authority
    )]
    pub vault: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct Withdraw<'info> {
    pub maker: Signer<'info>,

    #[account(address = lock.mint)]
    pub mint: Account<'info, Mint>,

    #[account(
        mut,
        seeds = [b"lock", mint.key().as_ref()],
        bump,
        has_one = maker,
        constraint = !lock.withdrawn
    )]
    pub lock: Account<'info, LockState>,

    /// CHECK: This is the PDA authority for the token vault.
    #[account(
        seeds = [b"vault-authority", lock.key().as_ref()],
        bump = lock.authority_bump
    )]
    pub vault_authority: UncheckedAccount<'info>,

    #[account(
        mut,
        address = lock.vault,
        token::mint = mint,
        token::authority = vault_authority
    )]
    pub vault: Account<'info, TokenAccount>,

    #[account(
        mut,
        constraint = maker_tokens.owner == maker.key(),
        constraint = maker_tokens.mint == mint.key()
    )]
    pub maker_tokens: Account<'info, TokenAccount>,

    pub token_program: Program<'info, Token>,
}

#[account]
pub struct LockState {
    pub maker: Pubkey,
    pub mint: Pubkey,
    pub vault: Pubkey,
    pub amount: u64,
    pub unlock_at: i64,
    pub authority_bump: u8,
    pub withdrawn: bool,
}

#[event]
pub struct LockCreated {
    pub maker: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
    pub unlock_at: i64,
}

#[event]
pub struct LockWithdrawn {
    pub maker: Pubkey,
    pub mint: Pubkey,
    pub amount: u64,
}

#[error_code]
pub enum LockError {
    #[msg("The lock amount must be greater than zero.")]
    InvalidAmount,
    #[msg("The mint authority must belong to the maker.")]
    InvalidMintAuthority,
    #[msg("The freeze authority must belong to the maker.")]
    InvalidFreezeAuthority,
    #[msg("The token supply is invalid.")]
    InvalidSupply,
    #[msg("The lock amount must equal exactly ten percent of supply.")]
    InvalidLockAmount,
    #[msg("The maker does not own enough tokens.")]
    InsufficientTokens,
    #[msg("The unlock timestamp overflowed.")]
    TimestampOverflow,
    #[msg("These tokens are still locked.")]
    TokensStillLocked,
    #[msg("These tokens have already been withdrawn.")]
    AlreadyWithdrawn,
}
