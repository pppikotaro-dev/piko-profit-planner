import { FIELDS, calculate, formatReport } from './calculator.js';
// 比較モデルと「分からない」の仮定値はここで変更できます。
export const MODELS = [
  { name: '低単価・販売数重視型', profit: 1500, cost: 800, rate: 60 },
  { name: 'バランス型', profit: 3000, cost: 1500, rate: 60 },
  { name: '高利益単価重視型', profit: 5000, cost: 3000, rate: 60 }
];
export const ASSUMPTIONS = { profit: 3000, cost: 1500, rate: 60 };
export function resolveValues(raw, unknown = {}) {
  return {...raw, ...Object.fromEntries(Object.keys(ASSUMPTIONS).filter(key => unknown[key]).map(key => [key, ASSUMPTIONS[key]]))};
}
export function assumptionText(unknown) {
  const items = Object.keys(ASSUMPTIONS).filter(key => unknown[key]).map(key => `${FIELDS[key].label}：${ASSUMPTIONS[key].toLocaleString('ja-JP')}${FIELDS[key].unit}`);
  return items.length ? `「分からない」に使用した仮定値：${items.join('、')}。実績値ではありません。` : 'すべて入力した数値で計算しています。';
}
export function compareModels(target, days) {
  return MODELS.map(model => {const values = {target, days, profit:model.profit, cost:model.cost, rate:model.rate}; return {name:model.name, values, result:calculate(values)};});
}
export function simpleReport(rows) {
  return '【かんたんモード】\n3モデルの利益・仕入れ単価・販売率は比較用の仮定です。実績や成果を示すものではありません。\n\n' + rows.map(row => `■${row.name}\n${formatReport(row.values,row.result)}`).join('\n\n');
}
