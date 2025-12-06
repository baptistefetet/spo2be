import { readFile, writeFile, mkdir } from 'fs/promises';
import { existsSync } from 'fs';
import { dirname } from 'path';
import { config } from '../config.js';

export async function loadTokens() {
  try {
    if (!existsSync(config.paths.tokens)) {
      return { spotify: null, youtube: null };
    }
    const data = await readFile(config.paths.tokens, 'utf-8');
    return JSON.parse(data);
  } catch {
    return { spotify: null, youtube: null };
  }
}

export async function saveTokens(tokens) {
  const dir = dirname(config.paths.tokens);
  if (!existsSync(dir)) {
    await mkdir(dir, { recursive: true });
  }
  await writeFile(config.paths.tokens, JSON.stringify(tokens, null, 2));
}

export async function saveSpotifyTokens(spotifyTokens) {
  const tokens = await loadTokens();
  tokens.spotify = {
    ...spotifyTokens,
    expires_at: Date.now() + spotifyTokens.expires_in * 1000,
  };
  await saveTokens(tokens);
  return tokens.spotify;
}

export async function saveYoutubeTokens(youtubeTokens) {
  const tokens = await loadTokens();
  tokens.youtube = {
    access_token: youtubeTokens.access_token,
    refresh_token: youtubeTokens.refresh_token,
    expires_at: youtubeTokens.expiry_date || Date.now() + 3600 * 1000,
    token_type: youtubeTokens.token_type,
    scope: youtubeTokens.scope,
  };
  await saveTokens(tokens);
  return tokens.youtube;
}

export function isTokenExpired(tokenData) {
  if (!tokenData || !tokenData.expires_at) return true;
  return Date.now() >= tokenData.expires_at - 60000; // 1 minute buffer
}
