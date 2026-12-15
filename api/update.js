'use strict';

const crypto = require('node:crypto');

const OWNER = process.env.GITHUB_OWNER || 'Limtforreal';
const REPO = process.env.GITHUB_REPO || 'Hof';
const BASE_BRANCH = process.env.GITHUB_BASE_BRANCH || 'main';
const API = 'https://api.github.com';
const MAX_FILE_BYTES = 15 * 1024 * 1024;
const MAX_CHUNK_BYTES = 2 * 1024 * 1024;
const MAX_FILES = 100;

function httpError(message, statusCode = 400) {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
}

function send(res, statusCode, body) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  return res.status(statusCode).json(body);
}

function getBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (Buffer.isBuffer(req.body)) {
    try { return JSON.parse(req.body.toString('utf8')); }
    catch { httpError('بيانات الطلب غير صالحة.'); }
  }
  if (typeof req.body === 'string') {
    try { return JSON.parse(req.body); }
    catch { httpError('بيانات الطلب غير صالحة.'); }
  }
  return {};
}

function authenticate(req) {
  const expected = process.env.UPDATE_ADMIN_KEY;
  const token = process.env.GITHUB_TOKEN;
  if (!expected || !token) {
    httpError('مركز التحديثات لم يكتمل إعداده في Vercel. أضف GITHUB_TOKEN وUPDATE_ADMIN_KEY.', 503);
  }
  const header = req.headers.authorization || '';
  const supplied = header.startsWith('Bearer ') ? header.slice(7) : '';
  const a = Buffer.from(supplied);
  const b = Buffer.from(expected);
  if (!supplied || a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    httpError('مفتاح مركز التحديثات غير صحيح.', 401);
  }
  return token;
}

function normalizePath(raw) {
  if (typeof raw !== 'string' || !raw || raw.length > 240) httpError('مسار ملف غير صالح.');
  if (raw.includes('\\') || raw.includes('\0') || raw.startsWith('/')) httpError('المسار غير مسموح.');
  let path = raw;
  const parts = path.split('/');
  if (parts.some(part => !part || part === '.' || part === '..')) httpError('المسار يحتوي على جزء غير آمن.');

  // Accept ZIPs that contain a single project folder.
  if (['HOF', 'AEGIS2_ALPHA', 'extracted'].includes(parts[0]) && parts.length > 1) {
    path = parts.slice(1).join('/');
  }

  if (path === 'index.html' || path === 'sw.js') return path;
  if (!/^(src|assets|vendor)\//.test(path)) {
    httpError(`التحديث مسموح به داخل src/ أو assets/ أو vendor/، أو لملفي index.html وsw.js فقط: ${path}`);
  }
  if (/(^|\/)\./.test(path) || /(^|\/)(?:api|update\.html|vercel\.json|\.env)(?:\/|$)/i.test(path)) {
    httpError('لا يمكن استبدال ملفات الإدارة أو الإعدادات الحساسة.');
  }
  if (/\.(?:env|pem|key)$/i.test(path) || /(^|\/)\.git(\/|$)/i.test(path)) {
    httpError('لا يمكن رفع ملفات أسرار أو إعدادات Git.');
  }
  return path;
}

async function github(token, path, options = {}) {
  const response = await fetch(`${API}${path}`, {
    method: options.method || 'GET',
    headers: {
      Accept: 'application/vnd.github+json',
      Authorization: `Bearer ${token}`,
      'X-GitHub-Api-Version': '2022-11-28',
      'User-Agent': 'HOF-Update-Center',
      ...(options.body ? { 'Content-Type': 'application/json' } : {})
    },
    body: options.body ? JSON.stringify(options.body) : undefined
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const status = response.status === 403 || response.status === 429 ? 503 : 502;
    httpError(`GitHub: ${data.message || `HTTP ${response.status}`}`, status);
  }
  return data;
}

function isDeployablePath(path) {
  const first = path.split('/')[0];
  if (path === '.vercelignore') return false;
  if (['.github', '.agents', '.claude', 'tests', 'tools', 'rollback', 'alpha118', 'AEGIS_242_FULL', 'upload_parts'].includes(first)) return false;
  if (path === 'skills-lock.json') return false;
  if (/\.(?:md|txt)$/i.test(path)) return false;
  return true;
}

async function getInventory(token) {
  const ref = await github(token, `/repos/${OWNER}/${REPO}/git/ref/heads/${BASE_BRANCH}`);
  const commitSha = ref.object.sha;
  const commit = await github(token, `/repos/${OWNER}/${REPO}/git/commits/${commitSha}`);
  const tree = await github(token, `/repos/${OWNER}/${REPO}/git/trees/${commit.tree.sha}?recursive=1`);
  if (tree.truncated) {
    httpError('قائمة الملفات أكبر من الحد الذي تسمح به GitHub في طلب واحد؛ لم أعرض قائمة ناقصة.', 503);
  }
  const files = (tree.tree || [])
    .filter(entry => entry.type === 'blob' && isDeployablePath(entry.path))
    .map(entry => ({ path: entry.path, size: Number(entry.size || 0), sha: entry.sha }))
    .sort((a, b) => a.path.localeCompare(b.path));
  return {
    branch: BASE_BRANCH,
    commit: commitSha,
    count: files.length,
    totalBytes: files.reduce((sum, file) => sum + file.size, 0),
    source: 'github-deploy-branch',
    files
  };
}

async function createChunkBlob(token, body) {
  const path = normalizePath(body.path);
  const encoded = body.contentBase64;
  if (typeof encoded !== 'string' ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    httpError('جزء الملف غير صالح.');
  }
  if (encoded.length > Math.ceil(MAX_CHUNK_BYTES / 3) * 4 + 8) {
    httpError('حجم جزء الملف أكبر من 2 MB.');
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (!bytes.length || bytes.length > MAX_CHUNK_BYTES || bytes.toString('base64') !== encoded) {
    httpError('حجم جزء الملف أو ترميزه غير صالح.');
  }
  const blob = await github(token, `/repos/${OWNER}/${REPO}/git/blobs`, {
    method: 'POST',
    body: { content: encoded, encoding: 'base64' }
  });
  return { path, sha: blob.sha, size: bytes.length };
}

async function assembleChunkBlobs(token, body) {
  const path = normalizePath(body.path);
  if (!Array.isArray(body.chunks) || body.chunks.length < 1 || body.chunks.length > 8) {
    httpError('عدد أجزاء الملف غير صالح.');
  }
  let total = 0;
  const buffers = [];
  for (const chunk of body.chunks) {
    if (!chunk || typeof chunk.sha !== 'string' || !/^[a-f0-9]{40}$/i.test(chunk.sha)) {
      httpError('معرّف جزء الملف غير صالح.');
    }
    const expectedSize = Number(chunk.size);
    if (!Number.isInteger(expectedSize) || expectedSize < 1 || expectedSize > MAX_CHUNK_BYTES) {
      httpError('حجم جزء الملف غير صالح.');
    }
    total += expectedSize;
    if (total > MAX_FILE_BYTES) httpError('حجم الملف بعد التجميع أكبر من 15 MB.');
    const blob = await github(token, `/repos/${OWNER}/${REPO}/git/blobs/${chunk.sha}`);
    if (blob.encoding !== 'base64' || typeof blob.content !== 'string') {
      httpError('تعذر قراءة جزء من الملف من GitHub.', 502);
    }
    const bytes = Buffer.from(blob.content.replace(/\s/g, ''), 'base64');
    if (bytes.length !== expectedSize || bytes.length > MAX_CHUNK_BYTES) {
      httpError('حجم جزء الملف لا يطابق البيانات المرسلة.', 502);
    }
    buffers.push(bytes);
  }
  const combined = Buffer.concat(buffers);
  if (combined.length !== total || combined.length > MAX_FILE_BYTES) {
    httpError('فشل التحقق من الملف بعد التجميع.', 502);
  }
  const blob = await github(token, `/repos/${OWNER}/${REPO}/git/blobs`, {
    method: 'POST',
    body: { content: combined.toString('base64'), encoding: 'base64' }
  });
  return { path, sha: blob.sha, size: combined.length };
}

async function createBlob(token, body) {
  const path = normalizePath(body.path);
  const encoded = body.contentBase64;
  if (typeof encoded !== 'string' ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(encoded)) {
    httpError('محتوى الملف غير صالح.');
  }
  if (encoded.length > Math.ceil(MAX_FILE_BYTES / 3) * 4 + 8) {
    httpError('حجم الملف أكبر من 3 MB.');
  }
  const bytes = Buffer.from(encoded, 'base64');
  if (bytes.length > MAX_FILE_BYTES || bytes.toString('base64') !== encoded) {
    httpError('حجم الملف أو ترميز Base64 غير صالح.');
  }
  const blob = await github(token, `/repos/${OWNER}/${REPO}/git/blobs`, {
    method: 'POST',
    body: { content: encoded, encoding: 'base64' }
  });
  return { path, sha: blob.sha, size: bytes.length };
}

async function createPullRequest(token, body) {
  if (!Array.isArray(body.files) || body.files.length < 1 || body.files.length > MAX_FILES) {
    httpError(`عدد الملفات يجب أن يكون بين 1 و${MAX_FILES}.`);
  }

  const seen = new Set();
  const tree = body.files.map(file => {
    const path = normalizePath(file.path);
    if (seen.has(path)) httpError(`الملف مكرر: ${path}`);
    seen.add(path);
    if (typeof file.sha !== 'string' || !/^[a-f0-9]{40}$/i.test(file.sha)) {
      httpError(`تعذر التحقق من الملف: ${path}`);
    }
    if (file.size !== undefined && (!Number.isInteger(Number(file.size)) || Number(file.size) < 0 || Number(file.size) > MAX_FILE_BYTES)) {
      httpError(`حجم الملف غير صالح أو أكبر من 15 MB: ${path}`);
    }
    return { path, mode: '100644', type: 'blob', sha: file.sha };
  });

  const ref = await github(token, `/repos/${OWNER}/${REPO}/git/ref/heads/${BASE_BRANCH}`);
  const parentSha = ref.object.sha;
  const parent = await github(token, `/repos/${OWNER}/${REPO}/git/commits/${parentSha}`);
  const existingTree = await github(token, `/repos/${OWNER}/${REPO}/git/trees/${parent.tree.sha}?recursive=1`);
  if (existingTree.truncated) httpError('تعذر التحقق من الملفات الحالية لأن GitHub أعاد شجرة غير مكتملة.', 503);
  const existingPaths = new Set((existingTree.tree || []).filter(entry => entry.type === 'blob').map(entry => entry.path));
  const replacedPaths = tree.filter(item => existingPaths.has(item.path)).map(item => item.path);
  const addedPaths = tree.filter(item => !existingPaths.has(item.path)).map(item => item.path);
  const newTree = await github(token, `/repos/${OWNER}/${REPO}/git/trees`, {
    method: 'POST',
    body: { base_tree: parent.tree.sha, tree }
  });

  const title = String(body.title || 'HOF game update').replace(/[\r\n]+/g, ' ').trim().slice(0, 100) || 'HOF game update';
  const commit = await github(token, `/repos/${OWNER}/${REPO}/git/commits`, {
    method: 'POST',
    body: {
      message: title,
      tree: newTree.sha,
      parents: [parentSha]
    }
  });

  const stamp = new Date().toISOString().replace(/[-:.TZ]/g, '').slice(0, 14);
  const branch = `hof-update/${stamp}-${crypto.randomBytes(3).toString('hex')}`;
  await github(token, `/repos/${OWNER}/${REPO}/git/refs`, {
    method: 'POST',
    body: { ref: `refs/heads/${branch}`, sha: commit.sha }
  });

  const paths = tree.map(item => `- \`${item.path}\``).join('\n');
  const description = String(body.description || '').trim().slice(0, 3000);
  const pr = await github(token, `/repos/${OWNER}/${REPO}/pulls`, {
    method: 'POST',
    body: {
      title,
      head: branch,
      base: BASE_BRANCH,
      body: [
        '## HOF Update Center',
        '',
        'تم إنشاء التحديث من مركز HOF Update Center.',
        '',
        description,
        '',
        `### الملفات (${tree.length})`,
        `- ملفات سيتم استبدالها: ${replacedPaths.length}`,
        `- ملفات جديدة: ${addedPaths.length}`,
        '',
        paths,
        '',
        'راجع Vercel Preview قبل دمج التحديث.'
      ].filter(Boolean).join('\n')
    }
  });

  return {
    number: pr.number,
    url: pr.html_url,
    branch,
    commit: commit.sha,
    files: tree.length,
    replaced: replacedPaths.length,
    added: addedPaths.length
  };
}

async function inspectPullRequest(token, number) {
  if (!Number.isInteger(number) || number <= 0) httpError('رقم Pull Request غير صالح.');
  const pr = await github(token, `/repos/${OWNER}/${REPO}/pulls/${number}`);
  if (pr.base?.ref !== BASE_BRANCH ||
      pr.head?.repo?.full_name?.toLowerCase() !== `${OWNER}/${REPO}`.toLowerCase() ||
      !String(pr.head?.ref || '').startsWith('hof-update/')) {
    httpError('هذا الطلب ليس تحديثاً صالحاً أنشأه HOF Update Center.', 403);
  }
  const [checkResult, commitStatus] = await Promise.all([
    github(token, `/repos/${OWNER}/${REPO}/commits/${pr.head.sha}/check-runs?per_page=100`),
    github(token, `/repos/${OWNER}/${REPO}/commits/${pr.head.sha}/status`)
  ]);
  const runs = checkResult.check_runs || [];
  const statuses = commitStatus.statuses || [];
  const vercelRuns = runs.filter(run =>
    /vercel/i.test(run.name || '') ||
    /vercel/i.test(run.app?.name || '') ||
    /vercel/i.test(run.app?.slug || '')
  );
  const vercelStatuses = statuses.filter(item => /vercel/i.test(item.context || ''));
  const pending = runs.filter(run => run.status !== 'completed');
  const failed = runs.filter(run =>
    run.status === 'completed' &&
    !['success', 'neutral', 'skipped'].includes(run.conclusion)
  );
  let vercelState = 'missing';
  let preview = null;
  if (vercelRuns.length) {
    if (vercelRuns.some(run => run.status !== 'completed')) vercelState = 'pending';
    else if (vercelRuns.every(run => run.conclusion === 'success')) vercelState = 'success';
    else vercelState = 'failed';
    preview = vercelRuns.map(run => run.details_url).find(Boolean) || null;
  } else if (vercelStatuses.length) {
    const latest = vercelStatuses[0];
    vercelState = latest.state === 'success' ? 'success' :
      latest.state === 'pending' ? 'pending' : 'failed';
    preview = latest.target_url || null;
  }
  const statusPending = statuses.filter(item => item.state === 'pending').length;
  const statusFailed = statuses.filter(item => ['failure', 'error'].includes(item.state)).length;
  return {
    number: pr.number,
    url: pr.html_url,
    state: pr.state,
    mergeable: pr.mergeable,
    headSha: pr.head.sha,
    vercelState,
    preview,
    pendingChecks: pending.length + statusPending,
    failedChecks: failed.length + statusFailed,
    checks: [
      ...runs.map(run => ({ name: run.name, status: run.status, conclusion: run.conclusion })),
      ...statuses.map(item => ({ name: item.context, status: item.state, conclusion: item.state }))
    ]
  };
}

async function publishPullRequest(token, body) {
  if (body.confirmPublish !== true) httpError('يجب تأكيد رغبتك في النشر.');
  const number = Number(body.pullNumber);
  const status = await inspectPullRequest(token, number);
  if (status.state !== 'open') httpError('طلب التحديث لم يعد مفتوحاً.', 409);
  if (status.vercelState !== 'success' || status.pendingChecks || status.failedChecks) {
    httpError('لا يمكن النشر قبل نجاح Vercel Preview وجميع الفحوصات.', 409);
  }
  if (status.mergeable === false) httpError('يوجد تعارض في التعديلات. حل التعارض من GitHub أولاً.', 409);

  const merged = await github(token, `/repos/${OWNER}/${REPO}/pulls/${number}/merge`, {
    method: 'PUT',
    body: { merge_method: 'squash' }
  });
  if (!merged.merged) httpError('GitHub لم يؤكد دمج التحديث.', 409);
  return {
    merged: true,
    sha: merged.sha,
    message: 'تم دمج التحديث. سيبدأ Vercel نشر النسخة الجديدة على اللعبة الأساسية.'
  };
}

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return send(res, 405, { error: 'استخدم POST فقط.' });
  }
  try {
    const token = authenticate(req);
    const body = getBody(req);
    const action = String(req.query?.action || body.action || '');
    if (action === 'inventory') return send(res, 200, await getInventory(token));
    if (action === 'chunk') return send(res, 200, await createChunkBlob(token, body));
    if (action === 'assemble') return send(res, 200, await assembleChunkBlobs(token, body));
    if (action === 'blob') return send(res, 200, await createBlob(token, body));
    if (action === 'commit') return send(res, 200, await createPullRequest(token, body));
    if (action === 'status') return send(res, 200, await inspectPullRequest(token, Number(body.pullNumber)));
    if (action === 'publish') return send(res, 200, await publishPullRequest(token, body));
    return send(res, 404, { error: 'عملية غير معروفة.' });
  } catch (error) {
    return send(res, error.statusCode || 500, { error: error.message || 'حدث خطأ غير متوقع.' });
  }
};
