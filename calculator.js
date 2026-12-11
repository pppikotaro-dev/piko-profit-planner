export const FIELDS = Object.freeze({
  target: { label: '目標月利', min: 10000, max: 500000, value: 100000, unit: '円' },
  profit: { label: '1商品あたりの平均利益', min: 500, max: 10000, value: 3000, unit: '円' },
  cost: { label: '平均仕入れ単価', min: 100, max: 10000, value: 1500, unit: '円' },
  rate: { label: '1か月以内に売れる商品の割合', min: 10, max: 100, value: 60, unit: '%' },
  days: { label: '月間仕入れ日数', min: 1, max: 30, value: 8, unit: '日' }
});
export const DEFAULTS = Object.freeze(Object.fromEntries(Object.entries(FIELDS).map(([key, field]) => [key, field.value])));
export const COMPARISON_PROFITS = Object.freeze([1000, 2000, 3000, 5000, 10000]);
export function validate(values) {
  const errors = {};
  for (const [key, field] of Object.entries(FIELDS)) {
    const value = values[key];
    if (value === '' || value === null || value === undefined) errors[key] = '数値を入力してください。';
    else if (typeof value !== 'number' || !Number.isFinite(value) || !Number.isInteger(value) || value < field.min || value > field.max) errors[key] = `${field.min.toLocaleString('ja-JP')}〜${field.max.toLocaleString('ja-JP')}${field.unit}の整数で入力してください。`;
  }
  return errors;
}
export function calculate(values) {
  if (Object.keys(validate(values)).length) throw new RangeError('入力範囲内の整数を指定してください。');
  const sales = Math.ceil(values.target / values.profit);
  // 整数の百分率で計算し、浮動小数点の誤差による余分な切り上げを避ける。
  const purchases = Math.ceil(sales * 100 / values.rate);
  return { sales, purchases, perTrip: Math.ceil(purchases / values.days), perDay: Math.ceil(purchases / 30), budget: purchases * values.cost, unsold: purchases - sales, comparison: COMPARISON_PROFITS.map(profit => ({ profit, sales: Math.ceil(values.target / profit) })) };
}
export function formatReport(values, result = calculate(values)) {
  const n = value => value.toLocaleString('ja-JP');
  return ['利益シミュレーター｜by ぴーこ', '', '【入力条件】', ...Object.entries(FIELDS).map(([key, field]) => `${field.label}：${n(values[key])}${field.unit}`), '', '【シミュレーション結果】', `月間販売目標：${n(result.sales)}点`, `月間仕入れ・出品目標：${n(result.purchases)}点`, `1回の仕入れ目標：${n(result.perTrip)}点`, `1日の出品目安：${n(result.perDay)}点`, `月間仕入れ総額：${n(result.budget)}円`, `想定売れ残り数：${n(result.unsold)}点`, '', '必要点数は各段階で切り上げ。1か月＝30日、既存在庫なしの簡易試算です。', '月間仕入れ総額と必要な手元資金は異なります。資金回転・固定経費などは考慮していません。', '実際の利益・販売率・成果を保証するものではありません。'].join('\n');
}
