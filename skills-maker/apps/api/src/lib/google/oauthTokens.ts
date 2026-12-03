import { env } from '@/config/env.js'

// ─────────────────────────────────────────────────────────────────────────────
// Google OAuth token refresh. Supabase ran the consent flow, so a refresh token is only
// redeemable by Supabase's own Google client — GOOGLE_OAUTH_CLIENT_ID/SECRET must be that
// exact pair. Callers treat a null result as "reconnect needed" rather than an error, so an
// unconfigured server degrades to a reconnect prompt instead of a crash.
// ─────────────────────────────────────────────────────────────────────────────

const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token'

export interface RefreshedGoogleToken {
  accessToken: string
  /** Absolute expiry, derived from the `expires_in` the token endpoint returned. */
  expiresAt: Date
}

export function isGoogleOAuthConfigured(): boolean {
  return Boolean(env.GOOGLE_OAUTH_CLIENT_ID && env.GOOGLE_OAUTH_CLIENT_SECRET)
}

/**
 * Exchange a refresh token for a fresh access token. Returns null on any failure — an expired
 * or revoked grant is an expected state (the candidate revoked access, or changed password),
 * not an exception: the mailbox surfaces it as `needsReconnect`.
 */
export async function refreshGoogleAccessToken(
  refreshToken: string,
): Promise<RefreshedGoogleToken | null> {
  if (!isGoogleOAuthConfigured()) return null

  const body = new URLSearchParams({
    client_id: env.GOOGLE_OAUTH_CLIENT_ID,
    client_secret: env.GOOGLE_OAUTH_CLIENT_SECRET,
    refresh_token: refreshToken,
    grant_type: 'refresh_token',
  })

  let response: Response
  try {
    response = await fetch(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body,
    })
  } catch (error) {
    console.error('[google/oauth] refresh request failed', error)
    return null
  }

  if (!response.ok) {
    console.error('[google/oauth] refresh rejected', response.status, await response.text())
    return null
  }

  const payload = (await response.json()) as { access_token?: string; expires_in?: number }
  if (!payload.access_token) return null

  const expiresInSeconds = typeof payload.expires_in === 'number' ? payload.expires_in : 3600
  return {
    accessToken: payload.access_token,
    expiresAt: new Date(Date.now() + expiresInSeconds * 1000),
  }
}
