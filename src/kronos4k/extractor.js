/**
 * KRONOS4K — addon Stremio (org.kronos4k.engine) como provider.
 *
 * El addon no tiene catálogo, solo streams: recibe un IMDb ID (+ temporada /
 * episodio para series) y devuelve links, casi todos HLS (.m3u8) en audio
 * latino. El bot ya sabe bajar HLS con ffmpeg, así que estos links entran
 * por el camino que ya existe.
 *
 * Cadena: TMDB id -> IMDb id (API TMDB external_ids) -> endpoint Stremio del
 * addon -> streams. Solo video directo validado por withWorkingStreams.
 *
 * Verificado 2026-11-26: MobLand S01E01, 6 streams (1080p latino); Matrix,
 * 11 streams. La llave TMDB es la misma que usan pelisjuanita y masters.
 */
import { fetchJson } from '../shared/http.js';

var TMDB_API_KEY = '439c478a771f35c05022f9feabcca01c';
var ADDON_BASE = 'https://addons.4rever.cc/u/kronos_master';
var UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function hdrs() {
  return { 'User-Agent': UA, Accept: 'application/json' };
}

function parseQuality(name, title) {
  var text = (name || '') + ' ' + (title || '');
  if (/\b(2160p|4k|uhd)\b/i.test(text)) return '2160p';
  if (/\b(1080p|full\s*hd|\bfhd\b)\b/i.test(text)) return '1080p';
  if (/\b720p\b/i.test(text)) return '720p';
  if (/\b480p\b/i.test(text)) return '480p';
  if (/\b360p\b/i.test(text)) return '360p';
  return '';
}

/** TMDB id -> IMDb id (tt...) vía la API de TMDB. */
function getImdbId(tmdbId, mediaType) {
  var tipo =
    String(mediaType || 'movie').toLowerCase() === 'movie' ? 'movie' : 'tv';
  var url =
    'https://api.themoviedb.org/3/' +
    tipo +
    '/' +
    tmdbId +
    '/external_ids?api_key=' +
    TMDB_API_KEY;
  return fetchJson(url, { headers: hdrs() }, 10000)
    .then(function (d) {
      return d && d.imdb_id ? String(d.imdb_id).trim() : '';
    })
    .catch(function () {
      return '';
    });
}

function extraer(tmdbId, mediaType, season, episode) {
  var id = parseInt(tmdbId, 10);
  if (!id || id <= 0) return Promise.resolve([]);
  var esTv = String(mediaType || '').toLowerCase() !== 'movie';
  return getImdbId(id, mediaType)
    .then(function (imdbId) {
      if (!imdbId) return [];
      var url;
      if (esTv) {
        var s = parseInt(season, 10);
        if (isNaN(s) || s < 1) s = 1;
        var e = parseInt(episode, 10);
        if (isNaN(e) || e < 1) e = 1;
        url = ADDON_BASE + '/stream/series/' + imdbId + ':' + s + ':' + e + '.json';
      } else {
        url = ADDON_BASE + '/stream/movie/' + imdbId + '.json';
      }
      return fetchJson(url, { headers: hdrs() }, 15000);
    })
    .then(function (data) {
      var streams = (data && Array.isArray(data.streams) && data.streams) || [];
      var out = [];
      streams.forEach(function (st) {
        if (!st || typeof st.url !== 'string') return;
        var u = st.url.trim();
        if (!/^https?:\/\//i.test(u)) return;
        var name = String(st.name || '')
          .replace(/\s+/g, ' ')
          .trim();
        var title = String(st.title || '')
          .replace(/\s+/g, ' ')
          .trim();
        var q = parseQuality(name, title);
        var label = [name, title].filter(Boolean).join(' | ');
        out.push({
          title: label || ('KRONOS4K ' + (q || '') + ' Latino').trim(),
          quality: q || 'HD',
          language: 'Latino',
          url: u,
          headers: { 'User-Agent': UA },
        });
      });
      return out;
    })
    .catch(function () {
      return [];
    });
}

export { extraer };
