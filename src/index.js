#!/usr/bin/env node

import { program } from 'commander';
import chalk from 'chalk';
import { getSpotifyClient, getSpotifyAuthStatus } from './auth/spotify-auth.js';
import { getYoutubeClient, getYoutubeAuthStatus } from './auth/youtube-auth.js';
import { syncAllPlaylists } from './sync/playlist-sync.js';

program
  .name('spotify-to-youtube')
  .description('Synchronise les playlists Spotify vers YouTube')
  .version('1.0.0');

program
  .command('sync')
  .description('Synchronise les playlists configurées')
  .action(async () => {
    try {
      // Authentification
      console.log(chalk.blue('Vérification des authentifications...\n'));

      await getSpotifyClient();
      console.log(chalk.green('✓ Spotify connecté'));

      await getYoutubeClient();
      console.log(chalk.green('✓ YouTube connecté'));

      // Synchronisation
      await syncAllPlaylists();

      console.log(chalk.green.bold('Synchronisation terminée !'));
    } catch (error) {
      console.error(chalk.red(`Erreur: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('auth')
  .description('Gérer l\'authentification')
  .argument('<service>', 'Service à authentifier (spotify ou youtube)')
  .action(async (service) => {
    try {
      if (service === 'spotify') {
        console.log(chalk.blue('Authentification Spotify...'));
        await getSpotifyClient(true);
        console.log(chalk.green('✓ Authentification Spotify réussie'));
      } else if (service === 'youtube') {
        console.log(chalk.blue('Authentification YouTube...'));
        await getYoutubeClient(true);
        console.log(chalk.green('✓ Authentification YouTube réussie'));
      } else {
        console.error(chalk.red('Service inconnu. Utilisez "spotify" ou "youtube"'));
        process.exit(1);
      }
    } catch (error) {
      console.error(chalk.red(`Erreur: ${error.message}`));
      process.exit(1);
    }
  });

program
  .command('status')
  .description('Affiche le statut des authentifications')
  .action(async () => {
    console.log(chalk.bold('\nStatut des authentifications:\n'));

    const spotifyStatus = await getSpotifyAuthStatus();
    const youtubeStatus = await getYoutubeAuthStatus();

    // Spotify
    console.log(chalk.bold('Spotify:'));
    if (spotifyStatus.authenticated) {
      if (spotifyStatus.expired) {
        console.log(chalk.yellow('  ⚠ Token expiré (sera rafraîchi automatiquement)'));
      } else {
        console.log(chalk.green('  ✓ Connecté'));
        if (spotifyStatus.expiresAt) {
          console.log(chalk.gray(`    Expire: ${spotifyStatus.expiresAt.toLocaleString()}`));
        }
      }
    } else {
      console.log(chalk.red('  ✗ Non connecté'));
      console.log(chalk.gray('    Exécutez: node src/index.js auth spotify'));
    }

    console.log();

    // YouTube
    console.log(chalk.bold('YouTube:'));
    if (youtubeStatus.authenticated) {
      if (youtubeStatus.expired) {
        console.log(chalk.yellow('  ⚠ Token expiré (sera rafraîchi automatiquement)'));
      } else {
        console.log(chalk.green('  ✓ Connecté'));
        if (youtubeStatus.expiresAt) {
          console.log(chalk.gray(`    Expire: ${youtubeStatus.expiresAt.toLocaleString()}`));
        }
      }
    } else {
      console.log(chalk.red('  ✗ Non connecté'));
      console.log(chalk.gray('    Exécutez: node src/index.js auth youtube'));
    }

    console.log();
  });

program.parse();
