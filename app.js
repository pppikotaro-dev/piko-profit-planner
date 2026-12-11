import { ASSUMPTIONS, resolveValues, assumptionText, compareModels, simpleReport } from './models.js';
import { FIELDS, DEFAULTS, validate, calculate, formatReport } from './calculator.js';
import { copyReport } from './clipboard.js';
const $ = id => document.getElementById(id);
const n = value => value.toLocaleString('ja-JP');
let mode = 'simple';
const remembered = {};
let currentReport = '', version = 0, liveTimer, copyAttempt = 0;
function update() {
  version++;
  const raw = Object.fromEntries(Object.keys(FIELDS).map(key => [key, $(key).value === '' ? '' : $(key).valueAsNumber]));
  const unknown = Object.fromEntries(Object.keys(ASSUMPTIONS).map(key => [key, mode === 'simple' || $(`${key}-unknown`).checked]));
  const values = resolveValues(raw, unknown);
  const errors = validate(values);
  for (const key of Object.keys(ASSUMPTIONS)) { $(key).disabled = unknown[key]; $(`${key}-range`).disabled = unknown[key]; }
  for (const key of Object.keys(FIELDS)) {
    $(key).setAttribute('aria-invalid', String(Boolean(errors[key])));
    $(`${key}-error`).textContent = errors[key] || '';
    // 無効入力中はスライダーを最後の有効値に保ち、入力を勝手に補正しない。
    if (!errors[key]) $(`${key}-range`).value = values[key];
    const slider = $(`${key}-range`);
    slider.style.setProperty('--fill', `${(Number(slider.value) - FIELDS[key].min) / (FIELDS[key].max - FIELDS[key].min) * 100}%`);
  }
  const valid = Object.keys(errors).length === 0;
  $('invalid').hidden = valid; $('output').hidden = !valid;
  $('copy').disabled = !valid;
  $('copy-status').textContent = '';
  clearTimeout(liveTimer);
  if (!valid) { currentReport = ''; $('report').value = ''; liveTimer = setTimeout(() => {$('live').textContent = '入力内容を確認してください。結果は一時的に非表示です。';}, 350); return; }
  const result = calculate(values);
  $('output').classList.toggle('large-values', result.purchases >= 1000 || result.budget >= 1000000);
  for (const key of ['sales', 'purchases', 'perTrip', 'perDay', 'budget', 'unsold']) $(key).textContent = n(result[key]);
  $('goal-caption').textContent = `月利 ${n(values.target)}円を目指すなら`;
  $('rate-caption').textContent = `月内販売率 ${values.rate}% で計算`;
  $('trip-caption').textContent = `月 ${values.days} 回に分けて仕入れるなら`;
  $('chart-caption').textContent = `目標月利 ${n(values.target)}円の場合`;
  $('bars').replaceChildren(...result.comparison.map(item => {
    const row = document.createElement('div'); row.className = 'bar-row';
    if (item.profit === values.profit) row.classList.add('current');
    const label = document.createElement('span'); label.className = 'bar-label'; label.textContent = `${n(item.profit)}円`;
    if (item.profit === values.profit) {const marker = document.createElement('small'); marker.textContent = unknown.profit ? '仮定値' : '入力中'; label.append(marker);}
    const track = document.createElement('div'); track.className = 'track'; track.setAttribute('aria-hidden', 'true');
    const bar = document.createElement('div'); bar.className = 'bar'; bar.style.width = `${item.sales / result.comparison[0].sales * 100}%`; track.append(bar);
    const value = document.createElement('strong'); value.textContent = `${n(item.sales)}点`;
    row.append(label, track, value); return row;
  }));
  $('detail-results').hidden = mode !== 'detail';
  $('simple-results').hidden = mode !== 'simple';
  $('simple-note').hidden = mode !== 'simple';
  $('assumption-note').textContent = assumptionText(unknown);
  if (mode === 'simple') {
    const rows = compareModels(values.target, values.days);
    renderModels(rows);
    currentReport = simpleReport(rows);
  } else currentReport = '【詳細モード】\n' + assumptionText(unknown) + '\n\n' + formatReport(values, result);
  $('report').value = currentReport;
  liveTimer = setTimeout(() => {$('live').textContent = mode === 'simple' ? '3つの仮定モデルの比較結果を更新しました。' : `計算結果。月間販売${result.sales}点、仕入れ・出品${result.purchases}点、仕入れ総額${n(result.budget)}円です。`;}, 350);
}
for (const key of Object.keys(FIELDS)) {
  $(key).addEventListener('input', update);
  $(`${key}-range`).addEventListener('input', () => {$(key).value = $(`${key}-range`).value; update();});
}
$('form').addEventListener('submit', event => event.preventDefault());
$('form').addEventListener('reset', event => {event.preventDefault(); for (const [key,value] of Object.entries(DEFAULTS)) $(key).value = value; $('manual').open = false; for (const key of Object.keys(ASSUMPTIONS)) $(`${key}-unknown`).checked = false; update();});
$('copy').addEventListener('click', async () => {
  if (!currentReport) return;
  const copiedVersion = version, attempt = ++copyAttempt;
  const success = await copyReport(currentReport);
  if (version !== copiedVersion || attempt !== copyAttempt) return;
  $('copy-status').textContent = success ? 'コピーしました。LINEのトークに貼り付けてください。' : '自動コピーが使えませんでした。下のテキストを選択してコピーしてください。';
  if (!success) $('manual').open = true;
});
$('select').addEventListener('click', () => {$('report').focus(); $('report').select(); $('report').setSelectionRange(0, $('report').value.length);});
function renderModels(rows) {
  const max = Math.max(...rows.map(row => row.result.purchases));
  const caption = document.createElement('p'); caption.className = 'help'; caption.textContent = `目標月利 ${n(rows[0].values.target)}円・仕入れ月${rows[0].values.days}日で比較。すべて比較用の仮定です。`;
  $('simple-results').replaceChildren(caption, ...rows.map(row => {
    const card = document.createElement('article'); card.className = 'model-card panel';
    const title = document.createElement('h3'); title.textContent = row.name;
    const assumptions = document.createElement('p'); assumptions.className = 'help';
    assumptions.textContent = `仮定：利益 ${n(row.values.profit)}円 / 仕入れ ${n(row.values.cost)}円 / 月内販売率 ${row.values.rate}%`;
    card.append(title, assumptions);
    for (const [key,label] of [['sales','月間販売'],['purchases','月間仕入れ・出品']]) {
      const line = document.createElement('div'); line.className = 'model-bar';
      const caption = document.createElement('span'); caption.textContent = label;
      const value = document.createElement('strong'); value.textContent = `${n(row.result[key])}点`;
      const track = document.createElement('div'); track.className = 'track'; track.setAttribute('aria-hidden','true');
      const bar = document.createElement('div'); bar.className = `bar ${key}`; bar.style.width = `${row.result[key] / max * 100}%`;track.append(bar);
      line.append(caption,value,track);card.append(line);
    }
    const list = document.createElement('dl'); list.className = 'model-details';
    for (const [key,label,unit] of [['perTrip','1回の仕入れ','点'],['perDay','1日の出品','点'],['budget','月間仕入れ総額','円'],['unsold','想定売れ残り','点']]) {
      const dt=document.createElement('dt');dt.textContent=label;
      const dd=document.createElement('dd');dd.textContent=`${n(row.result[key])}${unit}`;list.append(dt,dd);
    }
    card.append(list);return card;
  }));
}
for (const next of ['simple','detail']) $(`${next}-mode`).addEventListener('click', () => {
  mode = next;
  for (const name of ['simple','detail']) $(`${name}-mode`).setAttribute('aria-pressed',String(name === mode));
  document.querySelectorAll('.detail-field').forEach(field => field.hidden = mode === 'simple');
  $('mode-help').textContent = mode === 'simple' ? '目標月利と仕入れ日数だけで、3つの仮定モデルを比べられます。' : '自分の実績で試せます。分からない項目はチェックすると仮定値を使います。';
  update();
});
for (const key of Object.keys(ASSUMPTIONS)) $(`${key}-unknown`).addEventListener('change', () => {
  if ($(`${key}-unknown`).checked) { remembered[key] = $(key).value; $(key).value = ASSUMPTIONS[key]; }
  else $(key).value = remembered[key] ?? DEFAULTS[key];
  update();
});
// 再読み込みでブラウザが復元した値も初期化する。
for (const [key,value] of Object.entries(DEFAULTS)) $(key).value = value;
update();
