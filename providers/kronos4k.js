/**
 * kronos4k - Built from src/kronos4k/
 * Generated: 2026-11-26T22:44:38.333Z
 */

// src/shared/http.js
var FETCH_TIMEOUT = 12e3;
function fetchWithTimeout(url, options, timeout) {
  if (!options)
    options = {};
  var ms = timeout || FETCH_TIMEOUT;
  var controller = null;
  var signal = null;
  try {
    if (typeof AbortController !== "undefined") {
      controller = new AbortController();
      signal = controller.signal;
      if (typeof setTimeout !== "undefined") {
        (function(c) {
          setTimeout(function() {
            try {
              c.abort();
            } catch (e) {
            }
          }, ms);
        })(controller);
      }
    }
  } catch (e) {
    controller = null;
  }
  var headers = Object.assign({
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
    "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
    "Accept-Language": "es-MX,es;q=0.9,en;q=0.8"
  }, options.headers || {});
  var req = { headers, redirect: "follow" };
  if (signal)
    req.signal = signal;
  if (options.method)
    req.method = options.method;
  if (options.body)
    req.body = options.body;
  return fetch(url, Object.assign({}, options, req));
}
function fetchText(url, options, timeout) {
  return fetchWithTimeout(url, options, timeout).then(function(res) {
    if (!res.ok)
      throw new Error("HTTP " + res.status + " for " + url);
    return res.text();
  });
}
function fetchJson(url, options, timeout) {
  return fetchText(url, options, timeout).then(function(raw) {
    return JSON.parse(raw);
  });
}

// src/kronos4k/extractor.js
var TMDB_API_KEY = "439c478a771f35c05022f9feabcca01c";
var ADDON_BASE = "https://addons.4rever.cc/u/kronos_master";
var UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
function hdrs() {
  return { "User-Agent": UA, Accept: "application/json" };
}
function parseQuality(name, title) {
  var text = (name || "") + " " + (title || "");
  if (/\b(2160p|4k|uhd)\b/i.test(text))
    return "2160p";
  if (/\b(1080p|full\s*hd|\bfhd\b)\b/i.test(text))
    return "1080p";
  if (/\b720p\b/i.test(text))
    return "720p";
  if (/\b480p\b/i.test(text))
    return "480p";
  if (/\b360p\b/i.test(text))
    return "360p";
  return "";
}
function getImdbId(tmdbId, mediaType) {
  var tipo = String(mediaType || "movie").toLowerCase() === "movie" ? "movie" : "tv";
  var url = "https://api.themoviedb.org/3/" + tipo + "/" + tmdbId + "/external_ids?api_key=" + TMDB_API_KEY;
  return fetchJson(url, { headers: hdrs() }, 1e4).then(function(d) {
    return d && d.imdb_id ? String(d.imdb_id).trim() : "";
  }).catch(function() {
    return "";
  });
}
function extraer(tmdbId, mediaType, season, episode) {
  var id = parseInt(tmdbId, 10);
  if (!id || id <= 0)
    return Promise.resolve([]);
  var esTv = String(mediaType || "").toLowerCase() !== "movie";
  return getImdbId(id, mediaType).then(function(imdbId) {
    if (!imdbId)
      return [];
    var url;
    if (esTv) {
      var s = parseInt(season, 10);
      if (isNaN(s) || s < 1)
        s = 1;
      var e = parseInt(episode, 10);
      if (isNaN(e) || e < 1)
        e = 1;
      url = ADDON_BASE + "/stream/series/" + imdbId + ":" + s + ":" + e + ".json";
    } else {
      url = ADDON_BASE + "/stream/movie/" + imdbId + ".json";
    }
    return fetchJson(url, { headers: hdrs() }, 15e3);
  }).then(function(data) {
    var streams = data && Array.isArray(data.streams) && data.streams || [];
    var out = [];
    streams.forEach(function(st) {
      if (!st || typeof st.url !== "string")
        return;
      var u = st.url.trim();
      if (!/^https?:\/\//i.test(u))
        return;
      var name = String(st.name || "").replace(/\s+/g, " ").trim();
      var title = String(st.title || "").replace(/\s+/g, " ").trim();
      var q = parseQuality(name, title);
      var label = [name, title].filter(Boolean).join(" | ");
      out.push({
        title: label || ("KRONOS4K " + (q || "") + " Latino").trim(),
        quality: q || "HD",
        language: "Latino",
        url: u,
        headers: { "User-Agent": UA }
      });
    });
    return out;
  }).catch(function() {
    return [];
  });
}

// src/shared/validate.js
var VALIDATE_TIMEOUT_MS = 7e3;
var VALIDATE_CONCURRENCY = 4;
function isAllowedLanguage(lang) {
  if (lang === null || lang === void 0)
    return true;
  var s = String(lang).toLowerCase().trim();
  if (!s)
    return true;
  try {
    s = s.replace(/[áàäâ]/g, "a").replace(/[éèëê]/g, "e").replace(/[íìïî]/g, "i").replace(/[óòöô]/g, "o").replace(/[úùüû]/g, "u").replace(/ñ/g, "n");
  } catch (e) {
  }
  if (s === "desconocido" || s === "unknown" || s === "multi" || s === "n/a" || s === "-")
    return true;
  if (s.indexOf("latino") !== -1 || s.indexOf("lat") !== -1 || s.indexOf("es_mx") !== -1 || s.indexOf("es-mx") !== -1 || s.indexOf("es-la") !== -1 || s.indexOf("es_la") !== -1 || s === "mx" || s.indexOf("mx") !== -1)
    return true;
  if (s.indexOf("sub") !== -1 || s.indexOf("vose") !== -1)
    return true;
  if (s === "en" || s === "eng" || s.indexOf("english") !== -1 || s.indexOf("ingles") !== -1 || s.indexOf("en-") === 0 || s.indexOf("en_") === 0 || s.indexOf("en ") === 0 || s.indexOf(" en") !== -1)
    return true;
  if (s === "ja" || s === "jp" || s === "jpn" || s.indexOf("japanese") !== -1 || s.indexOf("japones") !== -1 || s.indexOf("ja-") === 0 || s.indexOf("ja_") === 0 || s.indexOf("jp-") === 0 || s.indexOf("jp_") === 0)
    return true;
  return false;
}
function qualityRank(q) {
  if (!q)
    return 0;
  var s = String(q).toLowerCase();
  if (s.indexOf("4k") !== -1 || s.indexOf("2160") !== -1)
    return 2160;
  var m = s.match(/(\d{3,4})\s*p/);
  if (m)
    return parseInt(m[1], 10);
  return 0;
}
function isM3u8(url) {
  return /\.m3u8(\?|#|$)/i.test(url || "");
}
function hasVideoExtension(url) {
  return /\.(mp4|m3u8|mkv|webm|ts|m4v|mov)(\?|#|$)/i.test(url || "");
}
function isVideoResponse(contentType, url) {
  var ct = "";
  try {
    ct = String(contentType || "").toLowerCase().split(";")[0].trim();
  } catch (e) {
    ct = "";
  }
  if (ct.indexOf("video/") === 0)
    return true;
  if (ct === "application/vnd.apple.mpegurl" || ct === "application/x-mpegurl")
    return true;
  if (ct === "application/octet-stream" || ct === "binary/octet-stream") {
    return hasVideoExtension(url);
  }
  if (!ct) {
    return hasVideoExtension(url);
  }
  return false;
}
function getContentType(res) {
  try {
    if (res && res.headers && typeof res.headers.get === "function") {
      return res.headers.get("content-type");
    }
  } catch (e) {
  }
  return "";
}
function checkUrl(url, headers, timeoutMs) {
  return new Promise(function(resolve) {
    var done = false;
    var timer = null;
    var controller = null;
    function finish(ok) {
      if (done)
        return;
      done = true;
      if (timer) {
        try {
          clearTimeout(timer);
        } catch (e) {
        }
        timer = null;
      }
      if (controller) {
        try {
          controller.abort();
        } catch (e) {
        }
      }
      resolve(!!ok);
    }
    if (!url || typeof url !== "string" || url.indexOf("http") !== 0) {
      resolve(false);
      return;
    }
    if (typeof setTimeout !== "undefined") {
      timer = setTimeout(function() {
        timer = null;
        finish(false);
      }, timeoutMs || VALIDATE_TIMEOUT_MS);
    }
    var reqHeaders = {
      "Range": "bytes=0-2047",
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    };
    if (headers) {
      for (var k in headers) {
        if (Object.prototype.hasOwnProperty.call(headers, k) && headers[k]) {
          reqHeaders[k] = headers[k];
        }
      }
    }
    var reqInit = { headers: reqHeaders, redirect: "follow" };
    try {
      if (typeof AbortController !== "undefined") {
        controller = new AbortController();
        reqInit.signal = controller.signal;
      }
    } catch (e) {
      controller = null;
    }
    fetch(url, reqInit).then(function(res) {
      var status = res.status;
      if (status === 200 || status === 206 || status === 416) {
        if (isM3u8(url)) {
          res.text().then(function(t) {
            finish(t && t.indexOf("#EXTM3U") !== -1);
          }).catch(function() {
            finish(true);
          });
        } else if (status === 416) {
          finish(true);
        } else if (!isVideoResponse(getContentType(res), url)) {
          try {
            if (controller)
              controller.abort();
          } catch (e) {
          }
          finish(false);
        } else {
          finish(true);
        }
      } else {
        finish(false);
      }
    }).catch(function() {
      finish(false);
    });
  });
}
function filterWorkingStreams(streams, opts) {
  opts = opts || {};
  var timeout = opts.timeoutMs || VALIDATE_TIMEOUT_MS;
  var concurrency = opts.concurrency || VALIDATE_CONCURRENCY;
  var seen = {};
  var uniq = [];
  (streams || []).forEach(function(s) {
    if (!s || !s.url || seen[s.url])
      return;
    if (!isAllowedLanguage(s.language))
      return;
    seen[s.url] = 1;
    uniq.push(s);
  });
  if (uniq.length === 0)
    return Promise.resolve([]);
  var results = new Array(uniq.length);
  var cursor = 0;
  function worker() {
    if (cursor >= uniq.length)
      return Promise.resolve();
    var i = cursor++;
    var st = uniq[i];
    return checkUrl(st.url, st.headers, timeout).then(function(ok) {
      results[i] = ok ? st : null;
    }).catch(function() {
      results[i] = null;
    }).then(worker);
  }
  var workers = [];
  var n = Math.min(concurrency, uniq.length);
  for (var w = 0; w < n; w++)
    workers.push(worker());
  return Promise.all(workers).then(function() {
    var alive = [];
    for (var i = 0; i < results.length; i++) {
      if (results[i])
        alive.push(results[i]);
    }
    alive.sort(function(a, b) {
      return qualityRank(b.quality) - qualityRank(a.quality);
    });
    return alive;
  }).catch(function() {
    return [];
  });
}
function withWorkingStreams(extractPromise) {
  return Promise.resolve(extractPromise).then(function(streams) {
    return filterWorkingStreams(streams);
  }).catch(function() {
    return [];
  });
}

// src/kronos4k/index.js
function withTimeout(promise, ms) {
  if (typeof setTimeout === "undefined")
    return promise;
  return Promise.race([
    promise,
    new Promise(function(res) {
      setTimeout(function() {
        res([]);
      }, ms);
    })
  ]);
}
function getStreams(tmdbId, mediaType, season, episode) {
  return withWorkingStreams(withTimeout(
    extraer(tmdbId, mediaType, season, episode).catch(function() {
      return [];
    }),
    55e3
  ));
}
module.exports = { getStreams };
