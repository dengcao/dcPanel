/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 证书管理：自带证书登记、自签名证书，以及标准 ACME（RFC 8555）免费证书。
 *
 * ACME 客户端直接用 Node 内置 crypto 与 fetch 实现，不依赖 acme.sh 之类的外部脚本：
 *   - HTTP-01：令牌文件写到 conf/nginx/acme-challenge，由 Nginx 对外提供；
 *   - DNS-01：调用 DNS 服务商 API 写 _acme-challenge TXT 记录，泛域名必须用这种方式；
 *   - 「手动」方式下由用户自己加 TXT 记录，面板只负责生成待验证的值并等待确认。
 * 签发完成后证书落在 conf/ssl/acme/<主域名>/，到期前 30 天自动续期。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { P, ensureDir } = require('./paths');
const store = require('./store');
const ssl = require('./ssl');
const { t } = require('./i18n');

const DEFAULT_DIRECTORY = 'https://acme-v02.api.letsencrypt.org/directory';
const RENEW_BEFORE = 30 * 24 * 3600 * 1000;
const USER_AGENT = 'dcPanel/1.0.0';

/** 可用的 DNS 服务商及所需凭据，供界面渲染表单 */
const PROVIDERS = {
  manual: { label: '手动添加 TXT 记录', fields: [] },
  cloudflare: { label: 'Cloudflare', fields: [{ key: 'token', label: 'API Token', secret: true }] },
  aliyun: {
    label: '阿里云 DNS',
    fields: [
      { key: 'accessKeyId', label: 'AccessKey ID' },
      { key: 'accessKeySecret', label: 'AccessKey Secret', secret: true },
    ],
  },
  dnspod: {
    label: '腾讯云 DNSPod',
    fields: [
      { key: 'secretId', label: 'SecretId' },
      { key: 'secretKey', label: 'SecretKey', secret: true },
    ],
  },
};

// ------------------------------------------------------------ 证书登记

function certInfo(file) {
  try {
    const x = new crypto.X509Certificate(fs.readFileSync(file, 'utf8'));
    const san = String(x.subjectAltName || '')
      .split(',')
      .map((s) => s.trim().replace(/^DNS:/i, ''))
      .filter(Boolean);
    return {
      ok: true,
      notBefore: Date.parse(x.validFrom),
      notAfter: Date.parse(x.validTo),
      san,
      issuer: String(x.issuer || '').replace(/\n/g, ', '),
      subject: String(x.subject || '').replace(/\n/g, ', '),
    };
  } catch (e) {
    return { ok: false, error: e.message };
  }
}

/** 证书列表，附带实时解析出的有效期与剩余天数 */
function list() {
  return store.get().certs.map((c) => {
    const exists = !!(c.cert && fs.existsSync(c.cert));
    const info = exists ? certInfo(c.cert) : { ok: false, error: t('err.fileNotFound', { file: c.cert || '' }) };
    const notAfter = info.ok ? info.notAfter : (c.notAfter || 0);
    return {
      ...c,
      ok: info.ok && !!(c.key && fs.existsSync(c.key)),
      error: info.ok ? null : info.error,
      notAfter,
      notBefore: info.ok ? info.notBefore : (c.notBefore || 0),
      issuer: info.ok ? info.issuer : (c.issuer || ''),
      domains: info.ok && info.san.length ? info.san : (c.domains || []),
      daysLeft: notAfter ? Math.floor((notAfter - Date.now()) / 86400000) : null,
      expired: notAfter ? notAfter < Date.now() : false,
    };
  });
}

function find(id) {
  const c = store.get().certs.find((x) => x.id === id);
  if (!c) throw new Error(t('err.certNotFound', { id }));
  return c;
}

function newId() { return 'cert-' + crypto.randomBytes(6).toString('hex'); }

function safeName(domain) {
  return String(domain).trim().toLowerCase().replace(/^\*\./, '').replace(/[^a-z0-9.\-_]/g, '_') || 'site';
}

/** 登记一张已有证书（用户自备或别处签发）。文件保持在原处，面板只记路径。 */
function addManual({ domains, cert, key, name }) {
  const certFile = path.resolve(String(cert || '').trim());
  const keyFile = path.resolve(String(key || '').trim());
  if (!fs.existsSync(certFile)) throw new Error(t('err.certMissing', { file: certFile }));
  if (!fs.existsSync(keyFile)) throw new Error(t('err.keyMissing', { file: keyFile }));

  const info = certInfo(certFile);
  if (!info.ok) throw new Error(info.error);

  const list_ = domains && domains.length ? domains.map((d) => String(d).trim().toLowerCase()).filter(Boolean) : info.san;
  const entry = {
    id: newId(),
    name: String(name || list_[0] || '').trim() || list_[0],
    domains: list_,
    cert: certFile,
    key: keyFile,
    source: 'manual',
    issuer: info.issuer,
    notBefore: info.notBefore,
    notAfter: info.notAfter,
    autoRenew: false,
    createdAt: Date.now(),
  };
  store.update((cfg) => { cfg.certs.push(entry); });
  return entry;
}

/** 生成并登记一张自签名证书，仅供本机 / 内网调试 */
function selfSigned(domain) {
  const r = ssl.generate(domain);
  const entry = {
    id: newId(),
    name: r.domain,
    domains: [r.domain],
    cert: r.cert,
    key: r.key,
    source: 'self',
    issuer: 'dcPanel 自签名',
    notBefore: Date.now(),
    notAfter: Date.parse(r.notAfter),
    autoRenew: false,
    createdAt: Date.now(),
  };
  store.update((cfg) => { cfg.certs.push(entry); });
  return entry;
}

function remove(id) {
  const c = find(id);
  store.update((cfg) => { cfg.certs = cfg.certs.filter((x) => x.id !== id); });
  // ACME 签发的证书目录在面板管辖范围内，一并清掉；用户自备的证书不动
  if (c.source === 'acme' && c.cert) {
    const dir = path.dirname(path.resolve(c.cert));
    if (dir.startsWith(path.resolve(P.acmeDir) + path.sep)) {
      try { fs.rmSync(dir, { recursive: true, force: true, maxRetries: 3, retryDelay: 200 }); } catch { /* 目录被占用时保留 */ }
    }
  }
  return { ok: true };
}

/** 把证书挂到站点的指定域名上（未指定域名时挂到证书覆盖的全部域名） */
async function apply({ id, siteId, domain }) {
  const c = find(id);
  const sites = require('./sites');
  const nginx = require('./nginx');
  const site = sites.get(siteId);

  const domains = site.domains.map((d) => {
    const hit = domain ? d.domain === domain : (c.domains || []).includes(d.domain);
    return hit ? { ...d, ssl: true, sslCert: c.cert, sslKey: c.key } : d;
  });
  if (!domains.some((d) => d.sslCert === c.cert)) throw new Error(t('err.certDomainNotInSite', { domain: domain || (c.domains || []).join(', ') }));

  const saved = await sites.update(siteId, { domains });
  try { await nginx.reload(); } catch { /* Nginx 未启动时忽略，配置已写入 */ }
  return saved;
}

// ------------------------------------------------------------ ACME 基础

const b64u = (buf) => Buffer.from(buf).toString('base64url');

let directoryCache = null;
let lastNonce = null;

async function directory() {
  const url = store.get().acme.directory || DEFAULT_DIRECTORY;
  if (directoryCache && directoryCache.url === url) return directoryCache;
  const res = await fetch(url, { headers: { 'user-agent': USER_AGENT } });
  if (!res.ok) throw new Error(`ACME 目录获取失败（${res.status}）`);
  const data = await res.json();
  directoryCache = { url, ...data };
  return directoryCache;
}

async function takeNonce() {
  if (lastNonce) { const n = lastNonce; lastNonce = null; return n; }
  const dir = await directory();
  const res = await fetch(dir.newNonce, { method: 'HEAD', headers: { 'user-agent': USER_AGENT } });
  const n = res.headers.get('replay-nonce');
  if (!n) throw new Error('ACME 未返回 nonce');
  return n;
}

function problem(data, status) {
  if (data && typeof data === 'object') {
    const parts = [data.detail || data.title].filter(Boolean);
    for (const sp of data.subproblems || []) if (sp.detail) parts.push(sp.detail);
    if (parts.length) return parts.join('；');
  }
  return `ACME 请求失败（${status}）`;
}

/** 组装并发送 JWS。payload 为空字符串时即 POST-as-GET */
async function post(url, payload, { jwk, kid, key, raw = false } = {}) {
  const nonce = await takeNonce();
  const header = { alg: 'RS256', nonce, url };
  if (kid) header.kid = kid; else header.jwk = jwk;
  const prot = b64u(JSON.stringify(header));
  const pay = payload === '' ? '' : b64u(JSON.stringify(payload));
  const signature = b64u(crypto.createSign('RSA-SHA256').update(`${prot}.${pay}`).sign(key));

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/jose+json', 'user-agent': USER_AGENT },
    body: JSON.stringify({ protected: prot, payload: pay, signature }),
  });
  const next = res.headers.get('replay-nonce');
  if (next) lastNonce = next;

  const text = await res.text();
  let data = null;
  if (text) { try { data = JSON.parse(text); } catch { data = null; } }
  if (!res.ok) throw new Error(problem(data, res.status));
  return { status: res.status, headers: res.headers, data, text: raw ? text : null };
}

/** ACME 账户：密钥落盘在 conf/ssl/acme/，账户 URL 记在 account.json */
async function ensureAccount() {
  const dir = ensureDir(P.acmeDir);
  const keyFile = path.join(dir, 'account.key');
  const metaFile = path.join(dir, 'account.json');

  let key;
  if (fs.existsSync(keyFile)) {
    key = crypto.createPrivateKey(fs.readFileSync(keyFile, 'utf8'));
  } else {
    const kp = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    key = kp.privateKey;
    fs.writeFileSync(keyFile, key.export({ type: 'pkcs8', format: 'pem' }), 'utf8');
  }

  let meta = {};
  try { meta = JSON.parse(fs.readFileSync(metaFile, 'utf8')); } catch { meta = {}; }

  const jwk = crypto.createPublicKey(key).export({ format: 'jwk' });
  const thumb = b64u(crypto.createHash('sha256').update(JSON.stringify({ e: jwk.e, kty: jwk.kty, n: jwk.n })).digest());

  if (!meta.url) {
    const dir_ = await directory();
    const email = String(store.get().acme.email || '').trim();
    const payload = { termsOfServiceAgreed: true };
    if (email) payload.contact = [`mailto:${email}`];
    const r = await post(dir_.newAccount, payload, { jwk, key });
    meta = { url: r.headers.get('location') || '', createdAt: Date.now() };
    fs.writeFileSync(metaFile, JSON.stringify(meta, null, 2), 'utf8');
  }

  return { key, jwk, thumb, url: meta.url };
}

// ------------------------------------------------------------ CSR

function buildCsr(domains, keys) {
  const spki = keys.publicKey.export({ type: 'spki', format: 'der' });
  const subject = ssl.seq(ssl.set(ssl.seq(ssl.oid(ssl.OID.commonName), ssl.utf8String(domains[0].replace(/^\*\./, '')))));
  const names = domains.map((d) => ssl.der(0x82, Buffer.from(d, 'ascii')));
  const san = ssl.seq(ssl.oid(ssl.OID.subjectAltName), ssl.octetString(ssl.seq(...names)));
  const attrs = ssl.der(0xa0, ssl.seq(ssl.oid('1.2.840.113549.1.9.14'), ssl.set(ssl.seq(san))));

  const cri = ssl.seq(ssl.integer(Buffer.from([0])), subject, spki, attrs);
  const sigAlg = ssl.seq(ssl.oid(ssl.OID.sha256WithRSA), ssl.nullValue());
  const sig = crypto.createSign('SHA256').update(cri).sign(keys.privateKey);
  return ssl.seq(cri, sigAlg, ssl.bitString(sig));
}

// ------------------------------------------------------------ DNS 服务商

const pct = (s) => encodeURIComponent(String(s)).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/** 由长到短的候选域名，用于匹配 DNS 服务商里托管的域 */
function zoneCandidates(fqdn) {
  const parts = fqdn.split('.');
  const out = [];
  for (let i = 0; i < parts.length - 1; i++) out.push(parts.slice(i).join('.'));
  return out;
}

function subOf(fqdn, zone) {
  const sub = fqdn.slice(0, -(zone.length + 1));
  return sub || '@';
}

function needCred(provider, cred, key) {
  if (!cred || !String(cred[key] || '').trim()) throw new Error(t('err.dnsCredMissing', { provider: PROVIDERS[provider].label }));
  return String(cred[key]).trim();
}

const DNS = {
  async cloudflare(cred, op, rec) {
    const token = needCred('cloudflare', cred, 'token');
    const api = async (p, init = {}) => {
      const res = await fetch('https://api.cloudflare.com/client/v4' + p, {
        ...init,
        headers: { authorization: `Bearer ${token}`, 'content-type': 'application/json' },
      });
      const data = await res.json();
      if (!data.success) throw new Error((data.errors || []).map((e) => e.message).join('；') || `Cloudflare ${res.status}`);
      return data.result;
    };
    if (op === 'add') {
      let zone = null;
      for (const z of zoneCandidates(rec.name)) {
        const r = await api(`/zones?name=${encodeURIComponent(z)}&status=active`);
        if (r && r.length) { zone = r[0]; break; }
      }
      if (!zone) throw new Error(t('err.dnsZoneNotFound', { domain: rec.name }));
      const r = await api(`/zones/${zone.id}/dns_records`, {
        method: 'POST',
        body: JSON.stringify({ type: 'TXT', name: rec.name, content: rec.value, ttl: 120 }),
      });
      return { provider: 'cloudflare', zone: zone.id, id: r.id };
    }
    await api(`/zones/${rec.zone}/dns_records/${rec.id}`, { method: 'DELETE' });
    return { ok: true };
  },

  async aliyun(cred, op, rec) {
    const id = needCred('aliyun', cred, 'accessKeyId');
    const secret = needCred('aliyun', cred, 'accessKeySecret');
    const call = async (action, params) => {
      const q = {
        ...params,
        Action: action,
        Format: 'JSON',
        Version: '2015-01-09',
        AccessKeyId: id,
        SignatureMethod: 'HMAC-SHA1',
        SignatureVersion: '1.0',
        SignatureNonce: crypto.randomBytes(8).toString('hex'),
        Timestamp: new Date().toISOString().replace(/\.\d+Z$/, 'Z'),
      };
      const canonical = Object.keys(q).sort().map((k) => `${pct(k)}=${pct(q[k])}`).join('&');
      q.Signature = crypto.createHmac('sha1', secret + '&').update(`GET&${pct('/')}&${pct(canonical)}`).digest('base64');
      const url = 'https://alidns.aliyuncs.com/?' + Object.keys(q).map((k) => `${pct(k)}=${pct(q[k])}`).join('&');
      const res = await fetch(url);
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.Message || `阿里云 DNS ${res.status}`);
      return data;
    };
    if (op === 'add') {
      let zone = null;
      const listData = await call('DescribeDomains', { PageSize: 100 });
      const owned = ((listData.Domains || {}).Domain || []).map((d) => d.DomainName);
      for (const z of zoneCandidates(rec.name)) if (owned.includes(z)) { zone = z; break; }
      if (!zone) throw new Error(t('err.dnsZoneNotFound', { domain: rec.name }));
      const r = await call('AddDomainRecord', { DomainName: zone, RR: subOf(rec.name, zone), Type: 'TXT', Value: rec.value, TTL: 600 });
      return { provider: 'aliyun', id: r.RecordId };
    }
    await call('DeleteDomainRecord', { RecordId: rec.id });
    return { ok: true };
  },

  async dnspod(cred, op, rec) {
    const secretId = needCred('dnspod', cred, 'secretId');
    const secretKey = needCred('dnspod', cred, 'secretKey');
    const host = 'dnspod.tencentcloudapi.com';
    const call = async (action, payload) => {
      const body = JSON.stringify(payload);
      const ts = Math.floor(Date.now() / 1000);
      const date = new Date(ts * 1000).toISOString().slice(0, 10);
      const hashed = crypto.createHash('sha256').update(body).digest('hex');
      const canonicalHeaders = `content-type:application/json; charset=utf-8\nhost:${host}\nx-tc-action:${action.toLowerCase()}\n`;
      const signedHeaders = 'content-type;host;x-tc-action';
      const canonicalRequest = ['POST', '/', '', canonicalHeaders, signedHeaders, hashed].join('\n');
      const scope = `${date}/dnspod/tc3_request`;
      const toSign = ['TC3-HMAC-SHA256', String(ts), scope, crypto.createHash('sha256').update(canonicalRequest).digest('hex')].join('\n');
      const hmac = (key, msg) => crypto.createHmac('sha256', key).update(msg).digest();
      const kSign = hmac(hmac(hmac('TC3' + secretKey, date), 'dnspod'), 'tc3_request');
      const signature = crypto.createHmac('sha256', kSign).update(toSign).digest('hex');
      const res = await fetch(`https://${host}/`, {
        method: 'POST',
        headers: {
          'content-type': 'application/json; charset=utf-8',
          host,
          'x-tc-action': action,
          'x-tc-version': '2021-03-23',
          'x-tc-timestamp': String(ts),
          authorization: `TC3-HMAC-SHA256 Credential=${secretId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}`,
        },
        body,
      });
      const data = await res.json().catch(() => ({}));
      const r = data.Response || {};
      if (r.Error) throw new Error(`${r.Error.Message}（${r.Error.Code}）`);
      return r;
    };
    if (op === 'add') {
      const r = await call('DescribeDomainList', {});
      const owned = (r.DomainList || []).map((d) => d.Name);
      let zone = null;
      for (const z of zoneCandidates(rec.name)) if (owned.includes(z)) { zone = z; break; }
      if (!zone) throw new Error(t('err.dnsZoneNotFound', { domain: rec.name }));
      const sub = subOf(rec.name, zone);
      const created = await call('CreateRecord', {
        Domain: zone,
        SubDomain: sub === '@' ? '_acme-challenge' : sub,
        RecordType: 'TXT',
        RecordLine: '默认',
        Value: rec.value,
        TTL: 600,
      });
      return { provider: 'dnspod', id: created.RecordId, zone };
    }
    await call('DeleteRecord', { Domain: rec.zone, RecordId: rec.id });
    return { ok: true };
  },
};

async function dnsAdd(provider, cred, name, value) {
  if (!DNS[provider]) throw new Error(t('err.dnsProvider', { provider }));
  return DNS[provider](cred, 'add', { name, value });
}

async function dnsRemove(cred, rec) {
  if (!rec || rec.provider === 'manual' || !DNS[rec.provider]) return { ok: true };
  try { return await DNS[rec.provider](cred, 'remove', rec); } catch { return { ok: false }; }
}

// ------------------------------------------------------------ 签发流程

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** 等待授权变为 valid；invalid 时把服务端给的原因带出去 */
async function waitAuthz(url, domain, key, kid) {
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    const r = await post(url, '', { key, kid });
    const st = r.data && r.data.status;
    if (st === 'valid') return true;
    if (st === 'invalid') {
      const ch = (r.data.challenges || []).find((c) => c.error);
      throw new Error(t('err.acmeAuthFailed', { domain, detail: ch ? ch.error.detail : problem(r.data, 0) }));
    }
    await sleep(2000);
  }
  throw new Error(t('err.acmeAuthFailed', { domain, detail: t('err.acmeTimeout') }));
}

async function waitOrder(url, key, kid) {
  const deadline = Date.now() + 5 * 60 * 1000;
  while (Date.now() < deadline) {
    const r = await post(url, '', { key, kid });
    const st = r.data && r.data.status;
    if (st === 'valid') {
      const cert = await post(r.data.certificate, '', { key, kid, raw: true });
      return cert.text;
    }
    if (st === 'invalid') throw new Error(t('err.acmeOrderFailed', { detail: problem(r.data, 0) }));
    await sleep(2000);
  }
  throw new Error(t('err.acmeOrderFailed', { detail: t('err.acmeTimeout') }));
}

function saveIssued(domains, pem, keys, method) {
  const dir = ensureDir(path.join(P.acmeDir, safeName(domains[0])));
  const certFile = path.join(dir, 'fullchain.pem');
  const keyFile = path.join(dir, 'privkey.pem');
  fs.writeFileSync(certFile, pem, 'utf8');
  fs.writeFileSync(keyFile, keys.privateKey.export({ type: 'pkcs8', format: 'pem' }), 'utf8');

  const info = certInfo(certFile);
  const entry = {
    id: newId(),
    name: domains[0],
    domains,
    cert: certFile,
    key: keyFile,
    source: 'acme',
    method,
    issuer: info.ok ? info.issuer : "Let's Encrypt",
    notBefore: info.ok ? info.notBefore : Date.now(),
    notAfter: info.ok ? info.notAfter : Date.now() + 90 * 86400000,
    autoRenew: true,
    createdAt: Date.now(),
    lastRenewAt: Date.now(),
  };
  store.update((cfg) => { cfg.certs.push(entry); });
  return entry;
}

/**
 * 申请证书。
 * method: http-01 | dns-01（泛域名只能 dns-01）
 * provider: dns-01 时使用的服务商，manual 表示由用户自己加记录
 */
async function issue({ domains, method = 'http-01', provider = '' }) {
  const list_ = (domains || []).map((d) => String(d).trim().toLowerCase()).filter(Boolean);
  if (!list_.length) throw new Error(t('err.noDomain'));
  if (!store.get().acme.email) throw new Error(t('err.acmeEmail'));

  const useDns = method === 'dns-01' || list_.some((d) => d.startsWith('*.'));
  const prov = useDns ? (provider || store.get().acme.dns.provider || 'manual') : '';
  const cred = useDns && prov !== 'manual' ? (store.get().acme.dns.credentials || {})[prov] : null;

  const acct = await ensureAccount();
  const dir = await directory();

  const order = await post(dir.newOrder, { identifiers: list_.map((value) => ({ type: 'dns', value })) }, { key: acct.key, kid: acct.url });
  const orderUrl = order.headers.get('location');
  const authzs = [];
  for (const url of order.data.authorizations) authzs.push((await post(url, '', { key: acct.key, kid: acct.url })).data);

  const cleanup = [];
  const prepared = [];
  const records = [];
  try {
    for (const a of authzs) {
      const domain = a.identifier.value;
      const type = useDns ? 'dns-01' : 'http-01';
      const ch = (a.challenges || []).find((c) => c.type === type);
      if (!ch) throw new Error(t('err.acmeNoChallenge', { domain, type }));

      const keyAuth = `${ch.token}.${acct.thumb}`;
      if (type === 'http-01') {
        ensureDir(P.acmeChallenge);
        const file = path.join(P.acmeChallenge, ch.token);
        fs.writeFileSync(file, keyAuth, 'utf8');
        cleanup.push(() => { try { fs.unlinkSync(file); } catch { /* 已清理 */ } });
      } else {
        const name = '_acme-challenge.' + domain.replace(/^\*\./, '');
        const value = b64u(crypto.createHash('sha256').update(keyAuth).digest());
        records.push({ domain, name, value });
        if (prov !== 'manual') {
          const rec = await dnsAdd(prov, cred, name, value);
          cleanup.push(() => dnsRemove(cred, rec));
        }
      }
      prepared.push({ authzUrl: a.url, challengeUrl: ch.url, domain, type });
    }
  } catch (e) {
    for (const fn of cleanup) { try { await fn(); } catch { /* 清理失败不掩盖原始错误 */ } }
    throw e;
  }

  // 手动 DNS 验证：把待添加的 TXT 记录交给界面，等用户确认后再继续
  if (prov === 'manual') {
    const id = 'pending-' + crypto.randomBytes(6).toString('hex');
    pending.set(id, { domains: list_, orderUrl, prepared, cleanup, acct, method: 'dns-01', createdAt: Date.now() });
    return { pending: true, id, records, method: 'dns-01', provider: prov };
  }

  // DNS 记录刚写进去需要一点时间生效
  if (useDns) await sleep(prov === 'cloudflare' ? 8000 : 20000);

  return finishOrder({ domains: list_, orderUrl, prepared, cleanup, acct, method: useDns ? 'dns-01' : 'http-01' });
}

const pending = new Map();

/** 手动 DNS 验证：用户加好 TXT 记录后继续走完签发 */
async function verifyManual(id) {
  const st = pending.get(id);
  if (!st) throw new Error(t('err.pendingExpired'));
  pending.delete(id);
  try {
    return await finishOrder(st);
  } catch (e) {
    for (const fn of st.cleanup) { try { await fn(); } catch { /* 同上 */ } }
    throw e;
  }
}

async function finishOrder(st) {
  const { acct } = st;
  try {
    for (const p of st.prepared) await post(p.challengeUrl, {}, { key: acct.key, kid: acct.url });
    for (const p of st.prepared) await waitAuthz(p.authzUrl, p.domain, acct.key, acct.url);

    const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
    const csr = buildCsr(st.domains, keys);
    await post((await post(st.orderUrl, '', { key: acct.key, kid: acct.url })).data.finalize, { csr: b64u(csr) }, { key: acct.key, kid: acct.url });

    const pem = await waitOrder(st.orderUrl, acct.key, acct.url);
    return saveIssued(st.domains, pem, keys, st.method);
  } finally {
    for (const fn of st.cleanup) { try { await fn(); } catch { /* 清理失败不影响已签发的证书 */ } }
  }
}

/** 续期：重新走一遍签发流程，覆盖原证书文件 */
async function renew(id) {
  const c = find(id);
  if (c.source !== 'acme') throw new Error(t('err.certNotRenewable', { name: c.name }));

  const before = c.cert;
  const fresh = await issue({ domains: c.domains, method: c.method || 'http-01', provider: store.get().acme.dns.provider });
  if (fresh.pending) return fresh;

  // 新证书落在独立目录，签发成功后再把旧条目指过去，失败时原证书仍可用
  store.update((cfg) => {
    cfg.certs = cfg.certs.filter((x) => x.id !== fresh.id);
    const cur = cfg.certs.find((x) => x.id === id);
    if (cur) Object.assign(cur, {
      cert: fresh.cert,
      key: fresh.key,
      notBefore: fresh.notBefore,
      notAfter: fresh.notAfter,
      issuer: fresh.issuer,
      lastRenewAt: Date.now(),
      lastError: '',
    });
  });
  if (before && path.dirname(before) !== path.dirname(fresh.cert)) {
    const oldDir = path.dirname(before);
    if (oldDir.startsWith(path.resolve(P.acmeDir) + path.sep)) {
      try { fs.rmSync(oldDir, { recursive: true, force: true }); } catch { /* 忽略 */ }
    }
  }
  return store.get().certs.find((x) => x.id === id);
}

/** 到期前 30 天内的 ACME 证书自动续期，供后台定时器调用 */
async function renewDue() {
  const out = [];
  if (!store.get().acme.autoRenew) return out;
  for (const c of list()) {
    if (c.source !== 'acme' || !c.autoRenew || !c.notAfter) continue;
    if (c.notAfter - Date.now() > RENEW_BEFORE) continue;
    try {
      const r = await renew(c.id);
      out.push({ id: c.id, name: c.name, ok: true, pending: !!r.pending });
    } catch (e) {
      store.update((cfg) => {
        const cur = cfg.certs.find((x) => x.id === c.id);
        if (cur) cur.lastError = e.message;
      });
      out.push({ id: c.id, name: c.name, ok: false, error: e.message });
    }
  }
  return out;
}

// ------------------------------------------------------------ 设置

function settings() {
  const cfg = store.get();
  const creds = cfg.acme.dns.credentials || {};
  return {
    directory: cfg.acme.directory || DEFAULT_DIRECTORY,
    email: cfg.acme.email || '',
    autoRenew: cfg.acme.autoRenew !== false,
    provider: cfg.acme.dns.provider || '',
    providers: PROVIDERS,
    // 只回传是否已配置，密钥本身不再回显到界面
    configured: Object.fromEntries(Object.keys(PROVIDERS).map((k) => [k, !!creds[k] && Object.keys(creds[k]).length > 0])),
  };
}

function saveSettings({ directory: dir, email, autoRenew, provider, credentials }) {
  store.update((cfg) => {
    if (dir !== undefined) cfg.acme.directory = String(dir || DEFAULT_DIRECTORY).trim() || DEFAULT_DIRECTORY;
    if (email !== undefined) cfg.acme.email = String(email || '').trim();
    if (autoRenew !== undefined) cfg.acme.autoRenew = !!autoRenew;
    if (provider !== undefined) cfg.acme.dns.provider = provider || '';
    if (credentials && provider && PROVIDERS[provider]) {
      const cur = cfg.acme.dns.credentials[provider] || {};
      const next = { ...cur };
      for (const f of PROVIDERS[provider].fields) {
        const v = credentials[f.key];
        if (v !== undefined && String(v).trim() !== '') next[f.key] = String(v).trim();
      }
      cfg.acme.dns.credentials[provider] = next;
    }
  });
  directoryCache = null;
  return settings();
}

module.exports = {
  list, find, addManual, selfSigned, remove, apply,
  issue, renew, renewDue, verifyManual, settings, saveSettings, certInfo, PROVIDERS,
};
