// The first list an Android app gets (vercel.json sends it here, app/scripts/files.mjs says why). The cookie makes its next
// question reach the real list: without it an app would never get past this one, so it is set in code, not in vercel.json.
module.exports = (req, res) => {
  res.setHeader('Set-Cookie', 'hof_all=1; Path=/src/; Max-Age=31536000');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 307; res.setHeader('Location', '/src/app-files-all.list'); res.end();
};
