import { extraer } from './extractor.js';
import { withWorkingStreams } from '../shared/validate.js';

// Cap total lookup at 55s (el scraper-service impone 60s por provider).
function withTimeout(promise, ms) {
  if (typeof setTimeout === 'undefined') return promise;
  return Promise.race([
    promise,
    new Promise(function (res) {
      setTimeout(function () {
        res([]);
      }, ms);
    }),
  ]);
}

/**
 * KRONOS4K — addon Stremio de streams en latino (1080p/720p, HLS).
 * @param {string} tmdbId
 * @param {string} mediaType 'movie' | 'series' | 'tv' | 'anime'
 */
function getStreams(tmdbId, mediaType, season, episode) {
  return withWorkingStreams(withTimeout(
    extraer(tmdbId, mediaType, season, episode).catch(function () {
      return [];
    }),
    55000
  ));
}

module.exports = { getStreams };
