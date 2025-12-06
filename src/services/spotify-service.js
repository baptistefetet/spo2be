import { getSpotifyClient } from '../auth/spotify-auth.js';
import { config } from '../config.js';

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function getPlaylistByName(name) {
  const client = await getSpotifyClient();
  let offset = 0;
  const limit = 50;

  while (true) {
    const response = await client.getUserPlaylists({ limit, offset });
    const playlists = response.body.items;

    const found = playlists.find(
      (p) => p.name.toLowerCase() === name.toLowerCase()
    );

    if (found) {
      return found;
    }

    if (playlists.length < limit) {
      break;
    }

    offset += limit;
    await sleep(config.rateLimit.spotifyDelay);
  }

  return null;
}

export async function getPlaylistTracks(playlistId) {
  const client = await getSpotifyClient();
  const tracks = [];
  let offset = 0;
  const limit = 100;

  while (true) {
    const response = await client.getPlaylistTracks(playlistId, {
      limit,
      offset,
      fields: 'items(track(name,artists(name))),next',
    });

    for (const item of response.body.items) {
      if (item.track) {
        tracks.push(item.track);
      }
    }

    if (!response.body.next) {
      break;
    }

    offset += limit;
    await sleep(config.rateLimit.spotifyDelay);
  }

  return tracks;
}

export function formatTrackForSearch(track) {
  const artists = track.artists.map((a) => a.name).join(', ');
  return `${artists} - ${track.name}`;
}
