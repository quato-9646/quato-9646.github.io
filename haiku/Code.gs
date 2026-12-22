// スプレッドシートの「拡張機能 → Apps Script」に貼る
// 列: A=日時 B=位置(0,1,2) C=句 D=公開(TRUEで他の人に出る)
// 受け付けない句なら理由を返す（index.htmlとCode.gsで同じもの）
const NG = /うんこ|うんち|ちんこ|ちんちん|ちんぽ|まんこ|おっぱい|せっくす|きんたま|きちがい|ぶっころ|ころすぞ|ころしてやる|しねよ|^しね$|しんでしまえ|じさつ|くそが|くそやろ|^くそ|ばかやろ|ばーか|^ばか$|ごみくず|れいぷ|ちかん/;
function reject(s) {
  if (!/^[ぁ-ゖー]{1,12}$/.test(s)) return "ひらがなだけで入力してください";
  if (NG.test(s)) return "その言葉は使えません";
  const gojuon = "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん";
  const inOrder = [...s].some((_, i) => i + 4 <= s.length && gojuon.includes(s.slice(i, i + 4)));
  if (inOrder || /(.)\1\1/.test(s) || /(.{2,4})\1\1/.test(s) ||
      /^[っんーゃゅょぁぃぅぇぉゎを]|っっ|んん|ーー/.test(s) ||
      /(^|[^きぎしじちぢにひびぴみりてでふ])[ゃゅょ]/.test(s))
    return "言葉として読めるように入力してください";
  return "";
}

// true: 投句をすぐ公開 / false: D列を手でTRUEにした句だけ公開
const AUTO_PUBLISH = true;

const sheet = () => SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];

function doPost(e) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const {p, t, uid} = JSON.parse(e.postData.contents);
    if (![0, 1, 2].includes(p) || typeof t !== 'string' || typeof uid !== 'string' || !/^[a-z0-9]{8,40}$/.test(uid) || reject(t)) return out('ng');
    const cache = CacheService.getScriptCache();
    if (cache.get(uid)) return out('wait');
    const n = [...t].filter(c => !'ぁぃぅぇぉゃゅょゎ'.includes(c)).length;
    if (Math.abs(n - (p === 1 ? 7 : 5)) > 1) return out('ng');
    const rows = sheet().getDataRange().getValues();
    if (rows.length > 5000 || rows.some(r => r[1] === p && r[2] === t)) return out('skip');
    sheet().appendRow([new Date(), p, t, AUTO_PUBLISH]);
    cache.put(uid, '1', 3600);
    return out('ok');
  } finally {
    lock.releaseLock();
  }
}

function doGet() {
  const list = sheet().getDataRange().getValues()
    .filter(r => r[3] === true)
    .map(r => ({p: r[1], t: r[2]}));
  return out(list);
}

const out = v => ContentService.createTextOutput(JSON.stringify(v))
  .setMimeType(ContentService.MimeType.JSON);
