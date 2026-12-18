/* runs VBot off the main thread: postMessage({id, variant, fen, level}) → {id, res:{uci, score, depth}} */
importScripts('vchess.js', 'vbot.js');
onmessage = e => {
  const { id, variant, fen, level } = e.data;
  let res = null;
  try { res = VBot.best(variant, fen, level); } catch (err) { res = { error: String(err) }; }
  postMessage({ id, res });
};
