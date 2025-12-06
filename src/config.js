import dotenv from 'dotenv';
import { fileURLToPath } from 'url';
import { dirname, join } from 'path';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '..');

export const config = {
  spotify: {
    clientId: process.env.SPOTIFY_CLIENT_ID,
    clientSecret: process.env.SPOTIFY_CLIENT_SECRET,
    redirectUri: 'http://127.0.0.1:8888/callback/spotify',
    scopes: ['playlist-read-private', 'playlist-read-collaborative'],
  },
  youtube: {
    clientId: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    redirectUri: 'http://127.0.0.1:8888/callback/google',
    scopes: ['https://www.googleapis.com/auth/youtube'],
  },
  server: {
    port: 8888,
  },
  paths: {
    root: ROOT_DIR,
    tokens: join(ROOT_DIR, 'data', 'tokens.json'),
    data: join(ROOT_DIR, 'data'),
  },
  playlists: [
    {
      spotifyName: 'ToYoutube',
      youtubeName: 'FromSpotify',
      youtubeDescription: 'Synchronisé depuis Spotify',
    }
  ],
  rateLimit: {
    spotifyDelay: 350,
    youtubeDelay: 500,
  },
};
