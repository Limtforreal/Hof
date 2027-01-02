// src/end-of-list, the last line of the first list an Android app gets (app/scripts/files.mjs says why). Whoever asks for it has
// every file before it, so only now the cookie lets the app see the real list. Any earlier, and one file lost on a phone line
// would leave an old app with "too big for mobile data".
module.exports = (req, res) => {
  res.setHeader('Set-Cookie', 'hof_done=1; Path=/src/; Max-Age=7200');
  res.setHeader('Cache-Control', 'no-store');
  res.statusCode = 404; res.end();
};
