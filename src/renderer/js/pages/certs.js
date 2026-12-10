/**
 * dcPanel - Windows 一体化 Web 环境栈
 * @version v1.0.0
 * @官网    http://d.5300.cn/dcPanel
 * @仓库    https://github.com/dengcao/dcPanel
 *          https://gitee.com/dengzhenhua/dcPanel
 *
 * 证书页：证书列表、ACME 免费申请（HTTP-01 / DNS-01）与续期、
 * 登记已有证书、自签名证书、把证书应用到站点。
 */

(function () {
  'use strict';

  const { h, clear, call, ok, err, busy, modal, confirmDialog, table, field, input, select, textarea, fmtTime } = window.UI;
  const { t } = window.I18N;
  const api = window.dcpanel;
  window.DCPages = window.DCPages || {};

  window.I18N.add({
    'certs.title': '证书',
    'certs.sub': '　共 {n} 张　ACME 证书到期前 30 天自动续期',
    'certs.issue': '申请免费证书',
    'certs.addManual': '登记已有证书',
    'certs.selfSigned': '生成自签名证书',
    'certs.settings': 'ACME 设置',
    'certs.browse': '浏览',
    'certs.col.name': '名称',
    'certs.col.domains': '域名',
    'certs.col.source': '来源',
    'certs.col.issuer': '颁发者',
    'certs.col.expire': '到期时间',
    'certs.col.status': '状态',
    'certs.col.actions': '操作',
    'certs.empty': '还没有证书，可以申请免费证书或登记一张已有证书',
    'certs.srcAcme': 'ACME',
    'certs.srcManual': '自备',
    'certs.srcSelf': '自签名',
    'certs.valid': '有效',
    'certs.expired': '已过期',
    'certs.soon': '即将到期',
    'certs.broken': '文件缺失',
    'certs.daysLeft': '剩余 {n} 天',
    'certs.autoRenew': '自动续期',
    'certs.lastError': '上次续期失败：{msg}',
    'certs.apply': '应用到站点',
    'certs.renew': '续期',
    'certs.remove': '删除',
    'certs.removeConfirm': '确定删除证书「{name}」吗？\nACME 签发的证书文件会一并删除，已应用到站点的配置需要重新指定证书。',
    'certs.removed': '证书已删除',
    'certs.renewed': '证书「{name}」已续期',
    'certs.renewPending': '续期需要先完成 DNS 验证，请在申请弹窗中重新发起',
    'certs.applied': '证书已应用到站点 {name}',
    'certs.applyTitle': '把证书应用到站点',
    'certs.fSite': '站点',
    'certs.fDomain': '域名',
    'certs.applyAll': '证书覆盖的全部域名',
    'certs.applyHelp': '只会替换所选域名上的 SSL 证书，站点其余配置不变。',
    'certs.noSite': '还没有站点，请先到「网站」页创建站点',
    'certs.issueTitle': '申请免费证书',
    'certs.fDomains': '域名',
    'certs.domainsPlaceholder': '每行一个域名，例如：\nexample.com\nwww.example.com\n*.example.com',
    'certs.domainsHelp': '泛域名（*.example.com）只能走 DNS-01 验证。',
    'certs.fMethod': '验证方式',
    'certs.methodHttp': 'HTTP-01（文件验证，域名需已解析到本机）',
    'certs.methodDns': 'DNS-01（添加 TXT 记录，支持泛域名）',
    'certs.fEmail': '邮箱',
    'certs.emailHelp': '用于接收 CA 的到期提醒，只保存在本机配置里。',
    'certs.fProvider': 'DNS 服务商',
    'certs.providerHelp': '选「手动添加 TXT 记录」时，面板会把需要添加的记录列出来，由你自行添加后再点验证。',
    'certs.credConfigured': '已配置，留空表示不修改',
    'certs.needDomain': '请至少填写一个域名',
    'certs.issueStart': '开始申请',
    'certs.issuing': '正在与 CA 通信，可能需要几十秒，请勿关闭窗口',
    'certs.issued': '证书「{name}」签发成功',
    'certs.pendingTitle': '添加 DNS 记录',
    'certs.pendingHelp': '请到域名服务商处添加下列 TXT 记录，生效后点击「验证并签发」。关闭本窗口后本次申请作废。',
    'certs.pendingName': '主机记录',
    'certs.pendingValue': '记录值',
    'certs.verify': '验证并签发',
    'certs.manualTitle': '登记已有证书',
    'certs.fCert': '证书文件',
    'certs.fKey': '私钥文件',
    'certs.fName': '名称',
    'certs.nameHelp': '留空则用证书里的第一个域名。',
    'certs.manualDomainsHelp': '留空则自动读取证书里的域名。',
    'certs.pickCert': '选择证书文件',
    'certs.pickKey': '选择私钥文件',
    'certs.added': '证书已登记',
    'certs.selfTitle': '生成自签名证书',
    'certs.fSelfDomain': '域名',
    'certs.selfHelp': '自签名证书浏览器会提示不受信任，适合本机或内网调试，不建议用于正式站点。',
    'certs.selfDone': '自签名证书已生成',
    'certs.settingsTitle': 'ACME 设置',
    'certs.fDirectory': 'ACME 目录地址',
    'certs.directoryHelp': '默认使用 Let\'s Encrypt，也可以填其它兼容 ACME 的 CA。',
    'certs.autoRenewHelp': '开启后，面板每天检查一次，到期前 30 天自动续期。',
    'certs.saved': '设置已保存',
  }, {
    'certs.title': 'Certificates',
    'certs.sub': '　{n} in total　ACME certificates renew automatically 30 days before expiry',
    'certs.issue': 'Request free certificate',
    'certs.addManual': 'Register existing certificate',
    'certs.selfSigned': 'Generate self-signed',
    'certs.settings': 'ACME settings',
    'certs.browse': 'Browse',
    'certs.col.name': 'Name',
    'certs.col.domains': 'Domains',
    'certs.col.source': 'Source',
    'certs.col.issuer': 'Issuer',
    'certs.col.expire': 'Expires',
    'certs.col.status': 'Status',
    'certs.col.actions': 'Actions',
    'certs.empty': 'No certificates yet. Request a free one or register an existing certificate.',
    'certs.srcAcme': 'ACME',
    'certs.srcManual': 'Own',
    'certs.srcSelf': 'Self-signed',
    'certs.valid': 'Valid',
    'certs.expired': 'Expired',
    'certs.soon': 'Expiring soon',
    'certs.broken': 'File missing',
    'certs.daysLeft': '{n} days left',
    'certs.autoRenew': 'Auto renew',
    'certs.lastError': 'Last renewal failed: {msg}',
    'certs.apply': 'Apply to site',
    'certs.renew': 'Renew',
    'certs.remove': 'Delete',
    'certs.removeConfirm': 'Delete the certificate "{name}"?\nFiles of ACME certificates are deleted as well; sites using it need a new certificate.',
    'certs.removed': 'Certificate deleted',
    'certs.renewed': 'Certificate "{name}" renewed',
    'certs.renewPending': 'Renewal needs DNS verification, please start again from the request dialog',
    'certs.applied': 'Certificate applied to site {name}',
    'certs.applyTitle': 'Apply certificate to a site',
    'certs.fSite': 'Site',
    'certs.fDomain': 'Domain',
    'certs.applyAll': 'All domains covered by the certificate',
    'certs.applyHelp': 'Only the SSL certificate of the selected domains is replaced; the rest of the site stays unchanged.',
    'certs.noSite': 'No sites yet, create one on the Sites page first',
    'certs.issueTitle': 'Request a free certificate',
    'certs.fDomains': 'Domains',
    'certs.domainsPlaceholder': 'One domain per line, for example:\nexample.com\nwww.example.com\n*.example.com',
    'certs.domainsHelp': 'Wildcard domains (*.example.com) require DNS-01 validation.',
    'certs.fMethod': 'Validation',
    'certs.methodHttp': 'HTTP-01 (file validation, the domain must already point to this machine)',
    'certs.methodDns': 'DNS-01 (TXT record, supports wildcards)',
    'certs.fEmail': 'Email',
    'certs.emailHelp': 'Used for expiry notices from the CA. Stored in the local configuration only.',
    'certs.fProvider': 'DNS provider',
    'certs.providerHelp': 'With "manual" the panel lists the TXT records to add, and you confirm once they are in place.',
    'certs.credConfigured': 'Configured, leave empty to keep it',
    'certs.needDomain': 'Please fill in at least one domain',
    'certs.issueStart': 'Start',
    'certs.issuing': 'Talking to the CA, this may take a while. Please keep this window open.',
    'certs.issued': 'Certificate "{name}" issued',
    'certs.pendingTitle': 'Add DNS records',
    'certs.pendingHelp': 'Add the TXT records below at your DNS provider, then click "Verify and issue". Closing this window cancels the request.',
    'certs.pendingName': 'Host',
    'certs.pendingValue': 'Value',
    'certs.verify': 'Verify and issue',
    'certs.manualTitle': 'Register an existing certificate',
    'certs.fCert': 'Certificate file',
    'certs.fKey': 'Private key file',
    'certs.fName': 'Name',
    'certs.nameHelp': 'Leave empty to use the first domain in the certificate.',
    'certs.manualDomainsHelp': 'Leave empty to read the domains from the certificate.',
    'certs.pickCert': 'Select the certificate file',
    'certs.pickKey': 'Select the private key file',
    'certs.added': 'Certificate registered',
    'certs.selfTitle': 'Generate a self-signed certificate',
    'certs.fSelfDomain': 'Domain',
    'certs.selfHelp': 'Browsers will warn about self-signed certificates. Fine for local or intranet testing, not for production.',
    'certs.selfDone': 'Self-signed certificate generated',
    'certs.settingsTitle': 'ACME settings',
    'certs.fDirectory': 'ACME directory URL',
    'certs.directoryHelp': 'Let\'s Encrypt by default; any other ACME compatible CA works too.',
    'certs.autoRenewHelp': 'When enabled the panel checks daily and renews 30 days before expiry.',
    'certs.saved': 'Settings saved',
  });

  const PEM_FILTERS = [{ name: 'PEM', extensions: ['pem', 'crt', 'cer'] }, { name: 'All files', extensions: ['*'] }];
  const KEY_FILTERS = [{ name: 'PEM', extensions: ['pem', 'key'] }, { name: 'All files', extensions: ['*'] }];

  function sourceLabel(src) {
    if (src === 'acme') return t('certs.srcAcme');
    if (src === 'self') return t('certs.srcSelf');
    return t('certs.srcManual');
  }

  function browseBtn(target, title, filters) {
    const b = h('button', { class: 'btn btn-sm', type: 'button' }, t('certs.browse'));
    b.onclick = async () => {
      try {
        const r = await call(api.app.pickFile, { title, defaultPath: target.value.trim() || undefined, filters });
        if (r && !r.canceled) target.value = r.path;
      } catch (e) { err(e); }
    };
    return b;
  }

  /** 按所选服务商渲染凭据输入框；已配置过的密钥不回显 */
  function credFields(provider, settings) {
    const def = settings.providers[provider];
    const box = h('div');
    if (!def || !def.fields.length) return box;
    const configured = settings.configured && settings.configured[provider];
    for (const f of def.fields) {
      const inp = input({ type: f.secret ? 'password' : 'text', placeholder: configured ? t('certs.credConfigured') : '' });
      inp.dataset.key = f.key;
      box.appendChild(field(f.label, inp));
    }
    return box;
  }

  function collectCreds(box) {
    const out = {};
    for (const inp of box.querySelectorAll('input[data-key]')) out[inp.dataset.key] = inp.value.trim();
    return out;
  }

  // ------------------------------------------------------------ 申请免费证书

  function openIssue(ctx, settings) {
    const domainsIn = textarea({ placeholder: t('certs.domainsPlaceholder') });
    domainsIn.style.minHeight = '96px';
    const emailIn = input({ type: 'email', value: settings.email || '' });
    const methodSel = select([
      { value: 'http-01', label: t('certs.methodHttp') },
      { value: 'dns-01', label: t('certs.methodDns') },
    ], { value: 'http-01' });
    const providerSel = select(
      Object.entries(settings.providers).map(([key, p]) => ({ value: key, label: p.label })),
      { value: settings.provider || 'manual' },
    );
    const credBox = h('div');
    const dnsBox = h('div', null, [
      field(t('certs.fProvider'), providerSel, t('certs.providerHelp')),
      credBox,
    ]);

    function syncMethod() {
      const dns = methodSel.value === 'dns-01';
      dnsBox.hidden = !dns;
      clear(credBox);
      if (dns) credBox.appendChild(credFields(providerSel.value, settings));
    }
    methodSel.addEventListener('change', syncMethod);
    providerSel.addEventListener('change', () => {
      clear(credBox);
      credBox.appendChild(credFields(providerSel.value, settings));
    });
    syncMethod();

    const startBtn = h('button', { class: 'btn btn-primary' }, t('certs.issueStart'));
    const m = modal({
      title: t('certs.issueTitle'),
      wide: true,
      body: h('div', null, [
        field(t('certs.fDomains'), domainsIn, t('certs.domainsHelp'), true),
        field(t('certs.fMethod'), methodSel),
        dnsBox,
        field(t('certs.fEmail'), emailIn, t('certs.emailHelp'), true),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('ui.cancel')), startBtn],
    });

    startBtn.onclick = busy(startBtn, async () => {
      const domains = domainsIn.value.split(/\r?\n/).map((s) => s.trim().toLowerCase()).filter(Boolean);
      if (!domains.length) throw new Error(t('certs.needDomain'));

      const dns = methodSel.value === 'dns-01';
      const provider = dns ? providerSel.value : '';
      await call(api.certs.saveSettings, {
        email: emailIn.value.trim(),
        provider: provider || undefined,
        credentials: dns && provider !== 'manual' ? collectCreds(credBox) : undefined,
      });

      const r = await call(api.certs.issue, { domains, method: methodSel.value, provider });
      m.close();
      if (r && r.pending) { openPending(ctx, r); return; }
      ok(t('certs.issued', { name: r.name }));
      ctx.refresh();
    });
  }

  /** 手动 DNS-01：列出待添加的 TXT 记录，用户加好后点验证 */
  function openPending(ctx, pending) {
    const rows = (pending.records || []).map((r) => h('div', { class: 'form-row' }, [
      h('div', { class: 'form-label' }, r.name),
      h('div', { class: 'mono', style: { wordBreak: 'break-all' } }, r.value),
    ]));
    const verifyBtn = h('button', { class: 'btn btn-primary' }, t('certs.verify'));
    const m = modal({
      title: t('certs.pendingTitle'),
      wide: true,
      body: h('div', null, [
        h('div', { class: 'alert alert-warn' }, t('certs.pendingHelp')),
        h('div', { class: 'form-row' }, [
          h('div', { class: 'form-label' }, t('certs.pendingName')),
          h('div', { class: 'form-label' }, t('certs.pendingValue')),
        ]),
        ...rows,
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('ui.cancel')), verifyBtn],
    });

    verifyBtn.onclick = busy(verifyBtn, async () => {
      const c = await call(api.certs.verifyManual, pending.id);
      m.close();
      ok(t('certs.issued', { name: c.name }));
      ctx.refresh();
    });
  }

  // ------------------------------------------------------------ 登记 / 自签名

  function openManual(ctx) {
    const certIn = input({ placeholder: 'fullchain.pem' });
    const keyIn = input({ placeholder: 'privkey.pem' });
    const nameIn = input();
    const domainsIn = textarea({ placeholder: t('certs.domainsPlaceholder') });
    domainsIn.style.minHeight = '70px';

    const saveBtn = h('button', { class: 'btn btn-primary' }, t('certs.addManual'));
    const m = modal({
      title: t('certs.manualTitle'),
      wide: true,
      body: h('div', null, [
        field(t('certs.fCert'), h('div', { class: 'path-row' }, [certIn, browseBtn(certIn, t('certs.pickCert'), PEM_FILTERS)]), null, true),
        field(t('certs.fKey'), h('div', { class: 'path-row' }, [keyIn, browseBtn(keyIn, t('certs.pickKey'), KEY_FILTERS)]), null, true),
        field(t('certs.fName'), nameIn, t('certs.nameHelp')),
        field(t('certs.fDomains'), domainsIn, t('certs.manualDomainsHelp')),
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('ui.cancel')), saveBtn],
    });

    saveBtn.onclick = busy(saveBtn, async () => {
      const domains = domainsIn.value.split(/\r?\n/).map((s) => s.trim().toLowerCase()).filter(Boolean);
      await call(api.certs.addManual, { cert: certIn.value.trim(), key: keyIn.value.trim(), name: nameIn.value.trim(), domains });
      m.close();
      ok(t('certs.added'));
      ctx.refresh();
    });
  }

  function openSelf(ctx) {
    const domainIn = input({ placeholder: 'localhost' });
    const genBtn = h('button', { class: 'btn btn-primary' }, t('certs.selfSigned'));
    const m = modal({
      title: t('certs.selfTitle'),
      body: h('div', null, [field(t('certs.fSelfDomain'), domainIn, t('certs.selfHelp'), true)]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('ui.cancel')), genBtn],
    });

    genBtn.onclick = busy(genBtn, async () => {
      await call(api.certs.selfSigned, domainIn.value.trim());
      m.close();
      ok(t('certs.selfDone'));
      ctx.refresh();
    });
  }

  // ------------------------------------------------------------ 应用到站点

  async function openApply(ctx, cert) {
    const sites = await call(api.sites.list);
    if (!sites.length) { err(new Error(t('certs.noSite'))); return; }

    const siteSel = select(sites.map((s) => ({ value: s.id, label: `${s.name}（${(s.domains || []).map((d) => d.domain).join(', ')}）` })), { value: sites[0].id });
    const domainSel = select([], {});
    const domainRow = field(t('certs.fDomain'), domainSel, t('certs.applyHelp'));

    function syncDomains() {
      const site = sites.find((s) => s.id === siteSel.value);
      const opts = [{ value: '', label: t('certs.applyAll') }]
        .concat(((site && site.domains) || []).map((d) => ({ value: d.domain, label: d.domain })));
      clear(domainSel);
      for (const o of opts) domainSel.appendChild(h('option', { value: o.value }, o.label));
    }
    siteSel.addEventListener('change', syncDomains);
    syncDomains();

    const applyBtn = h('button', { class: 'btn btn-primary' }, t('certs.apply'));
    const m = modal({
      title: t('certs.applyTitle'),
      wide: true,
      body: h('div', null, [
        field(t('certs.fName'), h('div', { class: 'mono' }, cert.name)),
        field(t('certs.fSite'), siteSel, null, true),
        domainRow,
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('ui.cancel')), applyBtn],
    });

    applyBtn.onclick = busy(applyBtn, async () => {
      const site = sites.find((s) => s.id === siteSel.value);
      await call(api.certs.apply, { id: cert.id, siteId: siteSel.value, domain: domainSel.value || undefined });
      m.close();
      ok(t('certs.applied', { name: site ? site.name : '' }));
      ctx.refresh();
    });
  }

  // ------------------------------------------------------------ ACME 设置

  function openSettings(ctx, settings) {
    const dirIn = input({ value: settings.directory || '' });
    const emailIn = input({ type: 'email', value: settings.email || '' });
    const autoChk = h('input', { type: 'checkbox' });
    autoChk.checked = !!settings.autoRenew;
    const providerSel = select(
      [{ value: '', label: '—' }].concat(Object.entries(settings.providers).map(([key, p]) => ({ value: key, label: p.label }))),
      { value: settings.provider || '' },
    );
    const credBox = h('div');

    function syncProvider() {
      clear(credBox);
      if (providerSel.value) credBox.appendChild(credFields(providerSel.value, settings));
    }
    providerSel.addEventListener('change', syncProvider);
    syncProvider();

    const saveBtn = h('button', { class: 'btn btn-primary' }, t('ui.ok'));
    const m = modal({
      title: t('certs.settingsTitle'),
      wide: true,
      body: h('div', null, [
        field(t('certs.fDirectory'), dirIn, t('certs.directoryHelp')),
        field(t('certs.fEmail'), emailIn, t('certs.emailHelp')),
        field(t('certs.autoRenew'), h('label', { class: 'checkbox-item' }, [autoChk, t('certs.autoRenew')]), t('certs.autoRenewHelp')),
        field(t('certs.fProvider'), providerSel),
        credBox,
      ]),
      foot: [h('button', { class: 'btn', onClick: () => m.close() }, t('ui.cancel')), saveBtn],
    });

    saveBtn.onclick = busy(saveBtn, async () => {
      await call(api.certs.saveSettings, {
        directory: dirIn.value.trim(),
        email: emailIn.value.trim(),
        autoRenew: autoChk.checked,
        provider: providerSel.value,
        credentials: providerSel.value ? collectCreds(credBox) : undefined,
      });
      m.close();
      ok(t('certs.saved'));
      ctx.refresh();
    });
  }

  // ------------------------------------------------------------ 页面

  async function render(host, ctx) {
    const [certs, settings] = await Promise.all([call(api.certs.list), call(api.certs.settings)]);

    host.appendChild(h('div', { class: 'card' }, [
      h('div', { class: 'card-head' }, [
        h('div', null, [
          h('span', { class: 'card-title' }, t('certs.title')),
          h('span', { class: 'card-sub' }, t('certs.sub', { n: certs.length })),
        ]),
        h('div', { class: 'btn-group' }, [
          h('button', { class: 'btn btn-primary', onClick: () => openIssue(ctx, settings) }, t('certs.issue')),
          h('button', { class: 'btn', onClick: () => openManual(ctx) }, t('certs.addManual')),
          h('button', { class: 'btn', onClick: () => openSelf(ctx) }, t('certs.selfSigned')),
          h('button', { class: 'btn', onClick: () => openSettings(ctx, settings) }, t('certs.settings')),
        ]),
      ]),
      h('div', { class: 'card-body tight' }, table([
        {
          title: t('certs.col.name'), width: '180px', render: (c) => h('div', null, [
            h('div', null, c.name),
            c.source === 'acme' && c.autoRenew ? h('div', { class: 'sub' }, t('certs.autoRenew')) : null,
            c.lastError ? h('div', { class: 'sub', title: c.lastError }, t('certs.lastError', { msg: c.lastError })) : null,
          ]),
        },
        {
          title: t('certs.col.domains'), render: (c) => h('div', { style: { display: 'flex', flexWrap: 'wrap', gap: '4px' } },
            (c.domains || []).map((d) => h('span', { class: 'tag' }, d))),
        },
        {
          title: t('certs.col.source'), width: '100px', render: (c) => h('span', { class: 'tag ' + (c.source === 'acme' ? 'tag-green' : '') }, sourceLabel(c.source)),
        },
        { title: t('certs.col.issuer'), width: '190px', render: (c) => h('span', { class: 'sub', title: c.issuer || '' }, c.issuer || '—') },
        {
          title: t('certs.col.expire'), width: '170px', render: (c) => h('div', null, [
            h('div', { class: 'mono' }, fmtTime(c.notAfter)),
            c.daysLeft !== null && c.daysLeft !== undefined ? h('div', { class: 'sub' }, t('certs.daysLeft', { n: c.daysLeft })) : null,
          ]),
        },
        {
          title: t('certs.col.status'), width: '100px', render: (c) => {
            if (!c.ok) return h('span', { class: 'tag tag-red', title: c.error || '' }, t('certs.broken'));
            if (c.expired) return h('span', { class: 'tag tag-red' }, t('certs.expired'));
            if (c.daysLeft !== null && c.daysLeft <= 30) return h('span', { class: 'tag' }, t('certs.soon'));
            return h('span', { class: 'tag tag-green' }, t('certs.valid'));
          },
        },
        {
          title: t('certs.col.actions'), align: 'right', render: (c) => {
            const applyBtn = h('button', { class: 'btn btn-sm btn-primary', onClick: () => openApply(ctx, c).catch(err) }, t('certs.apply'));
            const renewBtn = h('button', { class: 'btn btn-sm' }, t('certs.renew'));
            renewBtn.onclick = busy(renewBtn, async () => {
              const r = await call(api.certs.renew, c.id);
              if (r && r.pending) { openPending(ctx, r); return; }
              ok(t('certs.renewed', { name: c.name }));
              ctx.refresh();
            });
            renewBtn.disabled = c.source !== 'acme';

            const delBtn = h('button', { class: 'btn btn-sm btn-danger' }, t('certs.remove'));
            delBtn.onclick = busy(delBtn, async () => {
              if (!await confirmDialog(t('certs.removeConfirm', { name: c.name }), { danger: true, okText: t('certs.remove') })) return;
              await call(api.certs.remove, c.id);
              ok(t('certs.removed'));
              ctx.refresh();
            });

            return [applyBtn, renewBtn, delBtn];
          },
        },
      ], certs, t('certs.empty'))),
    ]));
  }

  window.DCPages.certs = { get title() { return t('page.certs'); }, render };
})();
