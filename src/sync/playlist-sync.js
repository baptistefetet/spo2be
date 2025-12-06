import ora from 'ora';
import chalk from 'chalk';
import { config } from '../config.js';
import { getPlaylistByName, getPlaylistTracks, formatTrackForSearch } from '../services/spotify-service.js';
import { searchVideo, deletePlaylistIfExists, createPlaylist, addVideoToPlaylist, QuotaExceededError } from '../services/youtube-service.js';

export async function syncPlaylist(spotifyName, youtubeName, youtubeDescription) {
  const stats = { found: 0, notFound: 0, errors: 0 };

  // 1. Récupérer la playlist Spotify par nom
  const spinner = ora(`Recherche de la playlist Spotify "${spotifyName}"...`).start();
  const spotifyPlaylist = await getPlaylistByName(spotifyName);

  if (!spotifyPlaylist) {
    spinner.fail(`Playlist Spotify "${spotifyName}" introuvable`);
    return null;
  }

  spinner.succeed(`Playlist Spotify trouvée: ${spotifyPlaylist.name}`);

  // 2. Récupérer les tracks
  const tracksSpinner = ora('Récupération des morceaux...').start();
  const tracks = await getPlaylistTracks(spotifyPlaylist.id);
  tracksSpinner.succeed(`${tracks.length} morceaux récupérés`);

  // 3. Supprimer la playlist YouTube existante
  const deleteSpinner = ora(`Suppression de la playlist YouTube existante "${youtubeName}"...`).start();
  const deleted = await deletePlaylistIfExists(youtubeName);
  if (deleted) {
    deleteSpinner.succeed('Ancienne playlist supprimée');
  } else {
    deleteSpinner.info('Aucune playlist existante à supprimer');
  }

  // 4. Créer la nouvelle playlist YouTube
  const createSpinner = ora(`Création de la playlist YouTube "${youtubeName}"...`).start();
  const youtubePlaylist = await createPlaylist(youtubeName, youtubeDescription);
  createSpinner.succeed(`Playlist créée: ${youtubePlaylist.title}`);

  // 5. Ajouter les vidéos
  console.log(chalk.blue('\nSynchronisation des morceaux:\n'));

  for (let i = 0; i < tracks.length; i++) {
    const track = tracks[i];
    const searchQuery = formatTrackForSearch(track);
    const progress = `[${i + 1}/${tracks.length}]`;

    try {
      const video = await searchVideo(searchQuery);

      if (video) {
        await addVideoToPlaylist(youtubePlaylist.id, video.id);
        console.log(chalk.green(`${progress} ✓ ${searchQuery}`));
        console.log(chalk.gray(`    → ${video.title}`));
        stats.found++;
      } else {
        console.log(chalk.yellow(`${progress} ✗ ${searchQuery} (non trouvé)`));
        stats.notFound++;
      }
    } catch (error) {
      if (error instanceof QuotaExceededError) {
        console.log(chalk.red.bold(`\n⚠ ${error.message}`));
        console.log(chalk.yellow(`Synchronisation arrêtée à ${i}/${tracks.length} morceaux.`));
        stats.quotaExceeded = true;
        break;
      }
      console.log(chalk.red(`${progress} ✗ ${searchQuery} (erreur: ${error.message})`));
      stats.errors++;
    }
  }

  return stats;
}

export async function syncAllPlaylists() {
  console.log(chalk.bold.cyan('\n🎵 Synchronisation Spotify → YouTube\n'));

  const results = [];
  let quotaExceeded = false;

  for (const playlist of config.playlists) {
    if (quotaExceeded) {
      console.log(chalk.yellow(`\n━━━ ${playlist.spotifyName} ━━━`));
      console.log(chalk.yellow('Ignorée (quota dépassé)\n'));
      continue;
    }

    console.log(chalk.bold(`\n━━━ ${playlist.spotifyName} ━━━\n`));

    const stats = await syncPlaylist(
      playlist.spotifyName,
      playlist.youtubeName,
      playlist.youtubeDescription
    );

    if (stats) {
      results.push({ name: playlist.spotifyName, stats });
      if (stats.quotaExceeded) {
        quotaExceeded = true;
      }
    }
  }

  // Résumé
  console.log(chalk.bold.cyan('\n\n━━━ Résumé ━━━\n'));

  for (const result of results) {
    console.log(chalk.bold(result.name));
    console.log(chalk.green(`  ✓ Trouvés: ${result.stats.found}`));
    console.log(chalk.yellow(`  ✗ Non trouvés: ${result.stats.notFound}`));
    if (result.stats.errors > 0) {
      console.log(chalk.red(`  ⚠ Erreurs: ${result.stats.errors}`));
    }
    if (result.stats.quotaExceeded) {
      console.log(chalk.red(`  ⚠ Interrompu: quota YouTube dépassé`));
    }
    console.log();
  }

  if (quotaExceeded) {
    console.log(chalk.yellow.bold('Le quota YouTube API est réinitialisé chaque jour à minuit (heure du Pacifique).\n'));
  }

  return results;
}
