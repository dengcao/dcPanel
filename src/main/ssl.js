/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 自签名证书生成。面板不依赖 openssl 等外部程序，
 * 直接用 Node 内置 crypto 拼出 X.509 v3 证书并落盘到 conf/ssl/。
 * 证书仅供本机 / 内网调试：浏览器会提示不受信任，用户随时可以换成自己的证书。
 */

'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { P, ensureDir } = require('./paths');
const { t } = require('./i18n');

/** 自签名证书默认有效期（天）。临时证书不必频繁重签，取一个足够长的值 */
const VALID_DAYS = 3650;

// ------------------------------------------------------------ ASN.1 DER

function der(tag, content) {
  return Buffer.concat([Buffer.from([tag]), derLength(content.length), content]);
}

function derLength(n) {
  if (n < 0x80) return Buffer.from([n]);
  const bytes = [];
  let v = n;
  while (v > 0) { bytes.unshift(v & 0xff); v = Math.floor(v / 0x100); }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

const seq = (...parts) => der(0x30, Buffer.concat(parts));
const set = (...parts) => der(0x31, Buffer.concat(parts));
const nullValue = () => der(0x05, Buffer.alloc(0));
const boolean = (v) => der(0x01, Buffer.from([v ? 0xff : 0x00]));
const octetString = (buf) => der(0x04, buf);
const utf8String = (s) => der(0x0c, Buffer.from(s, 'utf8'));
const bitString = (buf, unused = 0) => der(0x03, Buffer.concat([Buffer.from([unused]), buf]));

function integer(buf) {
  let b = Buffer.from(buf);
  let i = 0;
  while (i < b.length - 1 && b[i] === 0) i++;   // 去掉多余的前导零
  b = b.subarray(i);
  if (b[0] & 0x80) b = Buffer.concat([Buffer.from([0]), b]);
  return der(0x02, b);
}

function oid(dotted) {
  const parts = dotted.split('.').map(Number);
  const bytes = [parts[0] * 40 + parts[1]];
  for (const n of parts.slice(2)) {
    const enc = [n & 0x7f];
    let v = Math.floor(n / 128);
    while (v > 0) { enc.unshift((v & 0x7f) | 0x80); v = Math.floor(v / 128); }
    bytes.push(...enc);
  }
  return der(0x06, Buffer.from(bytes));
}

/** UTCTime：YYMMDDHHMMSSZ */
function utcTime(date) {
  const p = (n) => String(n).padStart(2, '0');
  const s = `${p(date.getUTCFullYear() % 100)}${p(date.getUTCMonth() + 1)}${p(date.getUTCDate())}`
    + `${p(date.getUTCHours())}${p(date.getUTCMinutes())}${p(date.getUTCSeconds())}Z`;
  return der(0x17, Buffer.from(s, 'ascii'));
}

// ------------------------------------------------------------ 证书组装

const OID = {
  commonName: '2.5.4.3',
  sha256WithRSA: '1.2.840.113549.1.1.11',
  basicConstraints: '2.5.29.19',
  keyUsage: '2.5.29.15',
  extKeyUsage: '2.5.29.37',
  subjectAltName: '2.5.29.17',
  serverAuth: '1.3.6.1.5.5.7.3.1',
};

function name(cn) {
  return seq(set(seq(oid(OID.commonName), utf8String(cn))));
}

/** subjectAltName：域名用 dNSName，IP 用 iPAddress */
function sanExtension(domain) {
  let entry;
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(domain)) {
    const octets = domain.split('.').map(Number);
    if (octets.some((n) => n > 255)) throw new Error(t('err.badIp', { domain }));
    entry = der(0x87, Buffer.from(octets));
  } else {
    entry = der(0x82, Buffer.from(domain, 'ascii'));
  }
  return seq(oid(OID.subjectAltName), octetString(seq(entry)));
}

function buildCertificate(domain, keys) {
  const spki = keys.publicKey.export({ type: 'spki', format: 'der' });
  const now = new Date(Date.now() - 24 * 3600 * 1000);
  const notAfter = new Date(Date.now() + VALID_DAYS * 24 * 3600 * 1000);

  const serial = crypto.randomBytes(16);
  serial[0] &= 0x7f;
  if (serial[0] === 0) serial[0] = 1;

  const sigAlg = seq(oid(OID.sha256WithRSA), nullValue());

  const extensions = seq(
    seq(oid(OID.basicConstraints), boolean(true), octetString(seq())),                       // CA:FALSE
    seq(oid(OID.keyUsage), boolean(true), octetString(bitString(Buffer.from([0xa0]), 5))),   // digitalSignature + keyEncipherment
    seq(oid(OID.extKeyUsage), octetString(seq(oid(OID.serverAuth)))),
    sanExtension(domain),
  );

  const tbs = seq(
    der(0xa0, integer(Buffer.from([2]))),   // v3
    integer(serial),
    sigAlg,
    name(domain),
    seq(utcTime(now), utcTime(notAfter)),
    name(domain),
    spki,
    der(0xa3, extensions),
  );

  const signature = crypto.createSign('SHA256').update(tbs).sign(keys.privateKey);
  const cert = seq(tbs, sigAlg, bitString(signature));

  return {
    certPem: pem('CERTIFICATE', cert),
    keyPem: keys.privateKey.export({ type: 'pkcs1', format: 'pem' }),
    notAfter,
  };
}

function pem(label, derBuf) {
  const b64 = derBuf.toString('base64').replace(/(.{64})/g, '$1\n');
  return `-----BEGIN ${label}-----\n${b64}${b64.endsWith('\n') ? '' : '\n'}-----END ${label}-----\n`;
}

// ------------------------------------------------------------ 对外接口

function safeName(domain) {
  return String(domain).trim().toLowerCase().replace(/[^a-z0-9.\-_]/g, '_') || 'site';
}

/**
 * 为指定域名生成自签名证书，返回落盘后的绝对路径。
 * 同一域名重复生成会覆盖旧文件（面板站点配置里保存的就是这两个路径）。
 */
function generate(domain) {
  const d = String(domain || '').trim().toLowerCase();
  if (!d) throw new Error(t('err.needDomain'));
  if (!/^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]*[a-z0-9])?)*$/.test(d)) throw new Error(t('err.domainBad', { domain: d }));

  const keys = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });
  const { certPem, keyPem, notAfter } = buildCertificate(d, keys);

  const dir = ensureDir(P.ssl);
  const base = safeName(d);
  const certFile = path.join(dir, base + '.pem');
  const keyFile = path.join(dir, base + '.key');
  fs.writeFileSync(certFile, certPem, 'utf8');
  fs.writeFileSync(keyFile, keyPem, 'utf8');

  return {
    domain: d,
    cert: certFile,
    key: keyFile,
    notAfter: notAfter.toISOString().slice(0, 10),
    selfSigned: true,
  };
}

module.exports = {
  generate, VALID_DAYS,
  // 供 certs.js 复用：ACME 签发时要用同一套 DER 编码拼 CSR
  der, derLength, seq, set, oid, integer, bitString, octetString, utf8String, nullValue, pem, OID,
};
