function isValidStreamUrl(value) {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed || /\s/.test(trimmed)) return false;
  return /^(https?|rtmps?|rtsp|udp|rtp|mms):\/\/\S+/i.test(trimmed) ||
    /\.(m3u8?|mpd|ts|mp4|webm|flv)(\?.*)?$/i.test(trimmed);
}

function parseClearKeyValue(rawValue, target = {}) {
  if (!rawValue) return target;
  if (typeof rawValue === 'object' && !Array.isArray(rawValue)) {
    for (const [k, v] of Object.entries(rawValue)) {
      if (k && v) target[String(k).trim()] = String(v).trim();
    }
    return target;
  }

  const trimmed = String(rawValue).trim();
  if (!trimmed) return target;

  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        for (const [k, v] of Object.entries(parsed)) {
          if (k && v) target[String(k).trim()] = String(v).trim();
        }
        return target;
      }
    } catch {
      // Fall through to colon-separated format
    }
  }

  const colonIdx = trimmed.indexOf(':');
  if (colonIdx > 0) {
    const kid = trimmed.slice(0, colonIdx).trim();
    const key = trimmed.slice(colonIdx + 1).trim();
    if (kid && key) {
      target[kid] = key;
    }
  }

  return target;
}

function extractExtinfTitle(line) {
  let inQuotes = false;
  let lastComma = -1;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"' && line[i - 1] !== '\\') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      lastComma = i;
    }
  }

  if (lastComma >= 0) {
    return line.slice(lastComma + 1).trim();
  }
  const fallback = line.split(',');
  return (fallback.pop() || '').trim();
}

function finalizeResult(channels) {
  const grouped = {};
  const normalized = [];

  channels.forEach((raw, idx) => {
    const streamUrl = typeof raw?.streamUrl === 'string' ? raw.streamUrl.trim() : '';
    if (!isValidStreamUrl(streamUrl)) return;

    const category = (raw.category && String(raw.category).trim()) || 'Uncategorized';
    const title = (raw.title && String(raw.title).trim()) || `Channel ${normalized.length + 1}`;
    const logo = raw.logo && String(raw.logo).trim() ? String(raw.logo).trim() : null;

    const channel = {
      id: `${idx}:${streamUrl}`,
      title,
      category,
      logo,
      streamUrl,
    };

    if (raw.clearkeys && Object.keys(raw.clearkeys).length > 0) {
      channel.clearkeys = raw.clearkeys;
    }
    if (raw.drm && Object.keys(raw.drm).length > 0) {
      channel.drm = raw.drm;
    }
    if (raw.headers && Object.keys(raw.headers).length > 0) {
      channel.headers = raw.headers;
    }

    normalized.push(channel);
    if (!grouped[category]) {
      grouped[category] = [];
    }
    grouped[category].push(channel);
  });

  return {
    channels: normalized,
    grouped,
    valid: normalized.length > 0,
  };
}

function normalizeGenericEntry(item, fallbackCategory = 'Uncategorized') {
  if (!item || typeof item !== 'object') return null;

  const streamUrl =
    item.streamUrl ??
    item.stream_url ??
    item.url ??
    item.stream ??
    item.link ??
    item.src ??
    item.uri ??
    item.location ??
    '';

  if (!isValidStreamUrl(String(streamUrl))) return null;

  const title =
    item.title ??
    item.name ??
    item.channel_name ??
    item.channelName ??
    item['tvg-name'] ??
    item.tvg_name ??
    'Unknown Channel';

  const category =
    item.category ??
    item.group ??
    item.group_title ??
    item['group-title'] ??
    item.groupTitle ??
    item.genre ??
    item.album ??
    fallbackCategory;

  const logo =
    item.logo ??
    item['tvg-logo'] ??
    item.tvg_logo ??
    item.tvgLogo ??
    item.icon ??
    item.img ??
    item.image ??
    null;

  const clearkeys = {};
  if (item.clearkeys) parseClearKeyValue(item.clearkeys, clearkeys);
  if (item.clearkey) parseClearKeyValue(item.clearkey, clearkeys);
  if (item.clearKey) parseClearKeyValue(item.clearKey, clearkeys);
  if (item.keys) parseClearKeyValue(item.keys, clearkeys);
  if (item.key) parseClearKeyValue(item.key, clearkeys);
  if (item.drm?.clearkeys) parseClearKeyValue(item.drm.clearkeys, clearkeys);
  if (item.drm?.clearkey) parseClearKeyValue(item.drm.clearkey, clearkeys);
  if (item.drm?.licenseKey) parseClearKeyValue(item.drm.licenseKey, clearkeys);

  const drm = {};
  if (item.drm?.widevineLicenseUrl) {
    drm.widevineLicenseUrl = String(item.drm.widevineLicenseUrl).trim();
  } else if (item.widevineLicenseUrl || item.licenseUrl) {
    drm.widevineLicenseUrl = String(item.widevineLicenseUrl || item.licenseUrl).trim();
  }

  return {
    title,
    category,
    logo,
    streamUrl: String(streamUrl).trim(),
    clearkeys,
    drm,
  };
}

export function parseM3UContent(content) {
  const lines = String(content || '').replace(/\r\n/g, '\n').split('\n');
  const channels = [];
  let currentChannel = null;

  const groupRegex = /(?:group-title|tvg-group)="([^"]+)"/i;
  const logoRegex = /tvg-logo="([^"]+)"/i;
  const nameRegex = /tvg-name="([^"]+)"/i;

  const ensurePendingChannel = () => {
    if (!currentChannel) {
      currentChannel = {
        title: 'Unknown Channel',
        category: 'Uncategorized',
        logo: null,
        streamUrl: '',
        clearkeys: {},
        drm: {},
        headers: {},
        _licenseType: '',
      };
    }
    return currentChannel;
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    if (trimmed.startsWith('#EXTINF:')) {
      const extTitle = extractExtinfTitle(trimmed);
      const groupMatch = trimmed.match(groupRegex);
      const logoMatch = trimmed.match(logoRegex);
      const nameMatch = trimmed.match(nameRegex);

      const pending = ensurePendingChannel();
      pending.title = extTitle || (nameMatch ? nameMatch[1].trim() : 'Unknown Channel');
      pending.category = groupMatch ? groupMatch[1].trim() : pending.category || 'Uncategorized';
      pending.logo = logoMatch ? logoMatch[1].trim() : pending.logo;
    } else if (trimmed.startsWith('#EXTGRP:')) {
      if (currentChannel) {
        const grp = trimmed.slice('#EXTGRP:'.length).trim();
        if (grp && (!currentChannel.category || currentChannel.category === 'Uncategorized')) {
          currentChannel.category = grp;
        }
      }
    } else if (trimmed.startsWith('#EXTVLCOPT:')) {
      const pending = ensurePendingChannel();
      const opt = trimmed.slice('#EXTVLCOPT:'.length).trim();
      const eqIdx = opt.indexOf('=');
      if (eqIdx > 0) {
        const optKey = opt.slice(0, eqIdx).trim().toLowerCase();
        const optVal = opt.slice(eqIdx + 1).trim();
        if (optKey === 'cenc_decryption_key') {
          parseClearKeyValue(optVal, pending.clearkeys);
        } else if (optKey === 'http-user-agent') {
          pending.headers['User-Agent'] = optVal;
        } else if (optKey === 'http-referer' || optKey === 'http-referrer') {
          pending.headers.Referer = optVal;
        }
      }
    } else if (trimmed.startsWith('#KODIPROP:')) {
      const pending = ensurePendingChannel();
      const prop = trimmed.slice('#KODIPROP:'.length).trim();
      const eqIdx = prop.indexOf('=');
      if (eqIdx > 0) {
        const propKey = prop.slice(0, eqIdx).trim().toLowerCase();
        const propVal = prop.slice(eqIdx + 1).trim();
        if (propKey === 'inputstream.adaptive.license_type') {
          pending._licenseType = propVal.toLowerCase();
        } else if (propKey === 'inputstream.adaptive.license_key') {
          if (pending._licenseType.includes('widevine') && /^https?:\/\//i.test(propVal)) {
            pending.drm.widevineLicenseUrl = propVal;
          } else {
            parseClearKeyValue(propVal, pending.clearkeys);
          }
        } else if (propKey === 'inputstream.adaptive.stream_headers') {
          pending.headers.streamHeaders = propVal;
        }
      }
    } else if (!trimmed.startsWith('#')) {
      if (currentChannel && isValidStreamUrl(trimmed)) {
        currentChannel.streamUrl = trimmed;
        delete currentChannel._licenseType;
        channels.push(currentChannel);
        currentChannel = null;
      } else if (!currentChannel && isValidStreamUrl(trimmed)) {
        // Ignore stray plain-text section dividers such as "ENTERTAINMENT" in M3U files
        // while still accepting standalone URL entries if needed.
        channels.push({
          title: `Channel ${channels.length + 1}`,
          category: 'Uncategorized',
          logo: null,
          streamUrl: trimmed,
        });
      }
    }
  }

  return { ...finalizeResult(channels), format: 'm3u' };
}

export function parseJSONContent(content) {
  let parsed;
  try {
    parsed = JSON.parse(content);
  } catch {
    return { channels: [], grouped: {}, format: 'json', valid: false };
  }

  const channels = [];

  if (Array.isArray(parsed)) {
    for (const item of parsed) {
      const normalized = normalizeGenericEntry(item);
      if (normalized) channels.push(normalized);
    }
  } else if (parsed && typeof parsed === 'object') {
    const listCandidate =
      parsed.channels ||
      parsed.streams ||
      parsed.items ||
      parsed.playlist ||
      parsed.list ||
      parsed.data;

    if (Array.isArray(listCandidate)) {
      for (const item of listCandidate) {
        const normalized = normalizeGenericEntry(item);
        if (normalized) channels.push(normalized);
      }
    } else {
      // Support category-keyed map: { "Sports": [ ... ], "News": [ ... ] }
      for (const [groupName, groupItems] of Object.entries(parsed)) {
        if (Array.isArray(groupItems)) {
          for (const item of groupItems) {
            const normalized = normalizeGenericEntry(item, groupName);
            if (normalized) channels.push(normalized);
          }
        }
      }
    }
  }

  return { ...finalizeResult(channels), format: 'json' };
}

function getXmlField(el, names) {
  for (const name of names) {
    const attrVal = el.getAttribute(name);
    if (attrVal && attrVal.trim()) return attrVal.trim();

    for (const child of el.children) {
      if (child.tagName.toLowerCase() === name.toLowerCase()) {
        const text = child.textContent?.trim();
        if (text) return text;
      }
    }
  }
  return '';
}

export function parseXMLContent(content) {
  if (typeof DOMParser === 'undefined') {
    return { channels: [], grouped: {}, format: 'xml', valid: false };
  }

  let doc;
  try {
    const parser = new DOMParser();
    doc = parser.parseFromString(String(content || ''), 'application/xml');
    if (doc.querySelector('parsererror')) {
      return { channels: [], grouped: {}, format: 'xml', valid: false };
    }
  } catch {
    return { channels: [], grouped: {}, format: 'xml', valid: false };
  }

  const channels = [];
  const collectElement = (el, fallbackCategory = 'Uncategorized') => {
    const streamUrl = getXmlField(el, [
      'streamUrl',
      'stream_url',
      'url',
      'location',
      'stream',
      'link',
      'src',
      'uri',
    ]);
    if (!isValidStreamUrl(streamUrl)) return;

    const title = getXmlField(el, ['title', 'name', 'channel_name', 'tvg-name', 'tvg_name']) || 'Unknown Channel';
    const category =
      getXmlField(el, ['category', 'group', 'group_title', 'group-title', 'genre', 'album']) || fallbackCategory;
    const logo = getXmlField(el, ['logo', 'tvg-logo', 'tvg_logo', 'icon', 'img', 'image']) || null;

    const clearkeyRaw = getXmlField(el, ['clearkey', 'clearkeys', 'key', 'keys']);
    const clearkeys = clearkeyRaw ? parseClearKeyValue(clearkeyRaw, {}) : {};

    channels.push({
      title,
      category,
      logo,
      streamUrl,
      clearkeys,
    });
  };

  // Category-grouped XML: <category name="..."> / <group name="..."> containing channel/item nodes
  const groupContainers = doc.querySelectorAll('category, group');
  let foundGrouped = false;
  groupContainers.forEach((groupEl) => {
    const groupName = groupEl.getAttribute('name') || groupEl.getAttribute('title') || 'Uncategorized';
    const childNodes = groupEl.querySelectorAll('channel, item, stream, track');
    if (childNodes.length > 0) {
      foundGrouped = true;
      childNodes.forEach((node) => collectElement(node, groupName));
    }
  });

  if (!foundGrouped) {
    const entryNodes = doc.querySelectorAll('channel, track, item, stream');
    entryNodes.forEach((node) => collectElement(node));
  }

  return { ...finalizeResult(channels), format: 'xml' };
}

export function parsePlaylistContent(content, filenameHint = '') {
  const text = typeof content === 'string' ? content.trim() : '';
  if (!text) {
    return { channels: [], grouped: {}, format: 'unsupported', valid: false };
  }

  const lowerName = String(filenameHint || '').toLowerCase();
  const orderedParsers = [];

  if (lowerName.endsWith('.json')) {
    orderedParsers.push(parseJSONContent, parseM3UContent, parseXMLContent);
  } else if (lowerName.endsWith('.xml')) {
    orderedParsers.push(parseXMLContent, parseM3UContent, parseJSONContent);
  } else if (lowerName.endsWith('.m3u') || lowerName.endsWith('.m3u8')) {
    orderedParsers.push(parseM3UContent, parseJSONContent, parseXMLContent);
  } else if (text.startsWith('{') || text.startsWith('[')) {
    orderedParsers.push(parseJSONContent, parseM3UContent, parseXMLContent);
  } else if (text.startsWith('<')) {
    orderedParsers.push(parseXMLContent, parseM3UContent, parseJSONContent);
  } else {
    orderedParsers.push(parseM3UContent, parseJSONContent, parseXMLContent);
  }

  for (const parser of orderedParsers) {
    const result = parser(text);
    if (result.valid) {
      return result;
    }
  }

  return { channels: [], grouped: {}, format: 'unsupported', valid: false };
}

export class PlaylistLoaderSystem {
  constructor(playlistUrl) {
    this.playlistUrl = playlistUrl;
    this.cache = null; // In-memory cache for the online vendor playlist
  }

  async fetchPlaylist({ forceRefresh = false } = {}) {
    if (this.cache && !forceRefresh) {
      return this.cache;
    }

    try {
      const response = await fetch(this.playlistUrl, forceRefresh ? { cache: 'no-cache' } : undefined);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      const text = await response.text();

      this.cache = this.parseM3U(text);
      console.log(`Parsed ${this.cache.channels.length} channels from playlist`);

      return this.cache;
    } catch (error) {
      console.error('Failed to load playlist:', error);
      return this.cache || { channels: [], grouped: {}, valid: false };
    }
  }

  parseM3U(content) {
    return parseM3UContent(content);
  }

  parse(content, filenameHint = '') {
    return parsePlaylistContent(content, filenameHint);
  }
}
