import SpotifyWebApi from 'spotify-web-api-node';
import express from 'express';
import open from 'open';
import { config } from '../config.js';
import { loadTokens, saveSpotifyTokens, isTokenExpired } from './token-storage.js';

let spotifyApi = null;

function createSpotifyClient() {
  return new SpotifyWebApi({
    clientId: config.spotify.clientId,
    clientSecret: config.spotify.clientSecret,
    redirectUri: config.spotify.redirectUri,
  });
}

async function refreshAccessToken(client, refreshToken) {
  client.setRefreshToken(refreshToken);
  const data = await client.refreshAccessToken();
  const tokens = await saveSpotifyTokens({
    access_token: data.body.access_token,
    refresh_token: refreshToken,
    expires_in: data.body.expires_in,
  });
  client.setAccessToken(tokens.access_token);
  return client;
}

function startAuthServer(client) {
  return new Promise((resolve, reject) => {
    const app = express();
    let server;

    app.get('/callback/spotify', async (req, res) => {
      const { code, error } = req.query;

      if (error) {
        res.send('Erreur d\'autorisation. Vous pouvez fermer cette fenêtre.');
        server.close();
        reject(new Error(error));
        return;
      }

      try {
        const data = await client.authorizationCodeGrant(code);
        await saveSpotifyTokens({
          access_token: data.body.access_token,
          refresh_token: data.body.refresh_token,
          expires_in: data.body.expires_in,
        });
        client.setAccessToken(data.body.access_token);
        client.setRefreshToken(data.body.refresh_token);

        res.send('Authentification Spotify réussie ! Vous pouvez fermer cette fenêtre.');
        server.close();
        resolve(client);
      } catch (err) {
        res.send('Erreur lors de l\'authentification. Vous pouvez fermer cette fenêtre.');
        server.close();
        reject(err);
      }
    });

    server = app.listen(config.server.port, () => {
      const authUrl = client.createAuthorizeURL(config.spotify.scopes, 'spotify-state');
      console.log('Ouverture du navigateur pour l\'authentification Spotify...');
      open(authUrl);
    });

    server.on('error', (err) => {
      if (err.code === 'EADDRINUSE') {
        reject(new Error(`Le port ${config.server.port} est déjà utilisé`));
      } else {
        reject(err);
      }
    });
  });
}

export async function getSpotifyClient(forceAuth = false) {
  if (spotifyApi && !forceAuth) {
    return spotifyApi;
  }

  const client = createSpotifyClient();
  const tokens = await loadTokens();

  if (!forceAuth && tokens.spotify && tokens.spotify.refresh_token) {
    if (isTokenExpired(tokens.spotify)) {
      console.log('Token Spotify expiré, rafraîchissement...');
      spotifyApi = await refreshAccessToken(client, tokens.spotify.refresh_token);
    } else {
      client.setAccessToken(tokens.spotify.access_token);
      client.setRefreshToken(tokens.spotify.refresh_token);
      spotifyApi = client;
    }
    return spotifyApi;
  }

  spotifyApi = await startAuthServer(client);
  return spotifyApi;
}

export async function getSpotifyAuthStatus() {
  const tokens = await loadTokens();
  if (!tokens.spotify) {
    return { authenticated: false };
  }
  return {
    authenticated: true,
    expired: isTokenExpired(tokens.spotify),
    expiresAt: tokens.spotify.expires_at ? new Date(tokens.spotify.expires_at) : null,
  };
}
