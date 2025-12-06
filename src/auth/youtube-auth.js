import { google } from 'googleapis';
import express from 'express';
import open from 'open';
import { config } from '../config.js';
import { loadTokens, saveYoutubeTokens, isTokenExpired } from './token-storage.js';

let youtubeClient = null;
let oauth2Client = null;

function createOAuth2Client() {
  return new google.auth.OAuth2(
    config.youtube.clientId,
    config.youtube.clientSecret,
    config.youtube.redirectUri
  );
}

async function refreshAccessToken(client, tokens) {
  client.setCredentials({
    refresh_token: tokens.refresh_token,
  });
  const { credentials } = await client.refreshAccessToken();
  await saveYoutubeTokens({
    access_token: credentials.access_token,
    refresh_token: tokens.refresh_token,
    expiry_date: credentials.expiry_date,
    token_type: credentials.token_type,
    scope: credentials.scope,
  });
  client.setCredentials(credentials);
  return client;
}

function startAuthServer(client) {
  return new Promise((resolve, reject) => {
    const app = express();
    let server;

    app.get('/callback/google', async (req, res) => {
      const { code, error } = req.query;

      if (error) {
        res.send('Erreur d\'autorisation. Vous pouvez fermer cette fenêtre.');
        server.close();
        reject(new Error(error));
        return;
      }

      try {
        const { tokens } = await client.getToken(code);
        client.setCredentials(tokens);
        await saveYoutubeTokens(tokens);

        res.send('Authentification YouTube réussie ! Vous pouvez fermer cette fenêtre.');
        server.close();
        resolve(client);
      } catch (err) {
        res.send('Erreur lors de l\'authentification. Vous pouvez fermer cette fenêtre.');
        server.close();
        reject(err);
      }
    });

    server = app.listen(config.server.port, () => {
      const authUrl = client.generateAuthUrl({
        access_type: 'offline',
        scope: config.youtube.scopes,
        prompt: 'consent',
      });
      console.log('Ouverture du navigateur pour l\'authentification YouTube...');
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

export async function getYoutubeClient(forceAuth = false) {
  if (youtubeClient && !forceAuth) {
    return youtubeClient;
  }

  oauth2Client = createOAuth2Client();
  const tokens = await loadTokens();

  if (!forceAuth && tokens.youtube && tokens.youtube.refresh_token) {
    if (isTokenExpired(tokens.youtube)) {
      console.log('Token YouTube expiré, rafraîchissement...');
      oauth2Client = await refreshAccessToken(oauth2Client, tokens.youtube);
    } else {
      oauth2Client.setCredentials({
        access_token: tokens.youtube.access_token,
        refresh_token: tokens.youtube.refresh_token,
      });
    }
  } else {
    oauth2Client = await startAuthServer(oauth2Client);
  }

  youtubeClient = google.youtube({ version: 'v3', auth: oauth2Client });
  return youtubeClient;
}

export async function getYoutubeAuthStatus() {
  const tokens = await loadTokens();
  if (!tokens.youtube) {
    return { authenticated: false };
  }
  return {
    authenticated: true,
    expired: isTokenExpired(tokens.youtube),
    expiresAt: tokens.youtube.expires_at ? new Date(tokens.youtube.expires_at) : null,
  };
}
