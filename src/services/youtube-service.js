import { getYoutubeClient } from '../auth/youtube-auth.js';
import { config } from '../config.js';

export class QuotaExceededError extends Error {
  constructor() {
    super('Quota YouTube API dépassé. Réessayez demain.');
    this.name = 'QuotaExceededError';
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function checkQuotaError(error) {
  const message = error.message || '';
  if (message.includes('quota') || error.code === 403) {
    throw new QuotaExceededError();
  }
  throw error;
}

export async function searchVideo(query) {
  const youtube = await getYoutubeClient();

  try {
    const response = await youtube.search.list({
      part: 'snippet',
      q: query,
      type: 'video',
      maxResults: 1,
    });

    await sleep(config.rateLimit.youtubeDelay);

    if (response.data.items && response.data.items.length > 0) {
      const video = response.data.items[0];
      return {
        id: video.id.videoId,
        title: video.snippet.title,
        channelTitle: video.snippet.channelTitle,
      };
    }

    return null;
  } catch (error) {
    checkQuotaError(error);
  }
}

export async function getMyPlaylists() {
  const youtube = await getYoutubeClient();
  const playlists = [];
  let pageToken = null;

  do {
    const response = await youtube.playlists.list({
      part: 'snippet',
      mine: true,
      maxResults: 50,
      pageToken,
    });

    if (response.data.items) {
      playlists.push(...response.data.items);
    }

    pageToken = response.data.nextPageToken;
    await sleep(config.rateLimit.youtubeDelay);
  } while (pageToken);

  return playlists;
}

export async function findPlaylistByName(name) {
  const playlists = await getMyPlaylists();
  return playlists.find(
    (p) => p.snippet.title.toLowerCase() === name.toLowerCase()
  );
}

export async function deletePlaylist(playlistId) {
  const youtube = await getYoutubeClient();
  await youtube.playlists.delete({ id: playlistId });
  await sleep(config.rateLimit.youtubeDelay);
}

export async function createPlaylist(title, description = '') {
  const youtube = await getYoutubeClient();

  const response = await youtube.playlists.insert({
    part: 'snippet,status',
    requestBody: {
      snippet: {
        title,
        description,
      },
      status: {
        privacyStatus: 'unlisted',
      },
    },
  });

  await sleep(config.rateLimit.youtubeDelay);

  return {
    id: response.data.id,
    title: response.data.snippet.title,
  };
}

export async function addVideoToPlaylist(playlistId, videoId) {
  const youtube = await getYoutubeClient();

  try {
    await youtube.playlistItems.insert({
      part: 'snippet',
      requestBody: {
        snippet: {
          playlistId,
          resourceId: {
            kind: 'youtube#video',
            videoId,
          },
        },
      },
    });

    await sleep(config.rateLimit.youtubeDelay);
  } catch (error) {
    checkQuotaError(error);
  }
}

export async function deletePlaylistIfExists(name) {
  const playlist = await findPlaylistByName(name);
  if (playlist) {
    await deletePlaylist(playlist.id);
    return true;
  }
  return false;
}
