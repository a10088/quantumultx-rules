// 小红书首页信息流：先过滤非普通笔记（广告等），再给标题加发布时间前缀
// 发布时间由笔记 ID 前 8 位十六进制解码（Unix 秒）
let body = $response.body;
try {
  const obj = JSON.parse(body);
  const items = obj && obj.data && Array.isArray(obj.data) ? obj.data
    : (obj && obj.data && Array.isArray(obj.data.items) ? obj.data.items : null);
  if (items) {
    const filtered = items.filter(it => !it || it.type === undefined || it.type === 'normal');
    const now = new Date();
    const pad = n => String(n).padStart(2, '0');
    for (const it of filtered) {
      const card = it && (it.note_card || it.noteCard || it);
      const id = (card && (card.note_id || card.id)) || (it && it.id) || '';
      const titleKey = card && card.display_title !== undefined ? 'display_title'
        : (card && card.title !== undefined ? 'title' : null);
      if (!id || !titleKey || typeof card[titleKey] !== 'string') continue;
      if (/^\(\d{2}-\d{2}|\d{4}-/.test(card[titleKey])) continue;
      const ts = parseInt(String(id).slice(0, 8), 16);
      if (!ts || isNaN(ts)) continue;
      const d = new Date(ts * 1000);
      const label = d.getFullYear() === now.getFullYear()
        ? `(${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}) `
        : `(${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}) `;
      card[titleKey] = label + card[titleKey];
    }
    if (Array.isArray(obj.data)) obj.data = filtered; else obj.data.items = filtered;
    body = JSON.stringify(obj);
  }
} catch (e) { console.log('rednote-feed-time-merged error: ' + e); }
$done({ body });
