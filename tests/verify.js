/**
 * 阿姨工作时长统计 v1.0.0 — 核心计算逻辑验证脚本
 * 纯 JS 实现，直接 node tests/verify.js 运行
 */

// ========== 内联依赖 ==========

const ONE_DAY_MS = 24 * 60 * 60 * 1000;
const CYCLE_MINUTES = 26 * 24 * 60; // 37440
const ONE_MINUTE_MS = 60 * 1000;

const HOLIDAY_DATES = new Set([
  '2025-01-01',
  '2025-01-28','2025-01-29','2025-01-30','2025-01-31',
  '2025-02-01','2025-02-02','2025-02-03',
  '2025-04-04','2025-04-05','2025-04-06',
  '2025-05-01','2025-05-02','2025-05-03','2025-05-04','2025-05-05',
  '2025-06-10',
  '2025-09-15','2025-09-16','2025-09-17',
  '2025-10-01','2025-10-02','2025-10-03','2025-10-04','2025-10-05','2025-10-06','2025-10-07',
  '2026-01-01',
  '2026-02-15','2026-02-16','2026-02-17',
  '2026-04-04',
  '2026-05-01','2026-05-02',
  '2026-06-19',
  '2026-09-25',
  '2026-10-01','2026-10-02','2026-10-03',
]);

function isHoliday(dateStr) { return HOLIDAY_DATES.has(dateStr); }

function toDateStr(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addArrivalMinutes(dateStr, minutes, total, details) {
  if (isHoliday(dateStr)) {
    details.push({ date: dateStr, label: '法定节假日到岗', multiplier: 2 });
    return total + minutes * 2;
  }
  return total + minutes;
}

function addDepartureMinutes(dateStr, minutes, total, details) {
  if (isHoliday(dateStr)) {
    details.push({ date: dateStr, label: '法定节假日离岗', multiplier: 1 });
    return total + minutes;
  }
  return total;
}

function emptyResult() {
  return { totalEffectiveDays: 0, totalMinutes: 0, completedCycles: 0, currentCycleDays: 0, isEligible: false, nextPaymentDate: null, holidayDetails: [], paymentSchedule: [] };
}

function estimatePaymentDate(entries, totalMinutes, completedCycles) {
  const firstStart = entries[0].startTime;
  const lastEnd = entries[entries.length - 1].endTime;
  const calendarDays = Math.max(1, (lastEnd.getTime() - firstStart.getTime()) / ONE_DAY_MS);
  const avgDailyMinutes = totalMinutes / calendarDays;
  const nextCycleTarget = (completedCycles + 1) * CYCLE_MINUTES;
  const remainingMinutes = nextCycleTarget - totalMinutes + CYCLE_MINUTES;
  const daysNeeded = remainingMinutes / Math.max(avgDailyMinutes, 1);
  const paymentDate = new Date(firstStart.getTime() + daysNeeded * ONE_DAY_MS);
  paymentDate.setHours(0, 0, 0, 0);
  return paymentDate;
}

function generatePaymentSchedule(firstStart, totalMinutes, completedCycles) {
  const now = new Date(); now.setHours(0, 0, 0, 0);
  const avgDailyMinutes = totalMinutes > 0 ? totalMinutes / Math.max(1, (Date.now() - firstStart.getTime()) / ONE_DAY_MS) : 24 * 60;
  const schedule = [];
  for (let i = 1; i <= 12; i++) {
    const cycleNum = completedCycles + i;
    const targetMinutes = cycleNum * CYCLE_MINUTES;
    const daysFromStart = targetMinutes / Math.max(avgDailyMinutes, 1);
    const paymentDate = new Date(firstStart.getTime() + (daysFromStart + 1) * ONE_DAY_MS);
    paymentDate.setHours(0, 0, 0, 0);
    let status = '预计发放';
    if (paymentDate < now) status = '已过期';
    else if (i === 1 && totalMinutes < CYCLE_MINUTES) status = 'Pending';
    schedule.push({ cycle: cycleNum, paymentDate, status });
  }
  return schedule;
}

function calculate(entries) {
  if (entries.length === 0) return emptyResult();
  const sorted = [...entries].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  let totalMinutes = 0;
  const holidayDetails = [];

  for (const entry of sorted) {
    const { startTime, endTime } = entry;
    const startStr = toDateStr(startTime);
    const endStr = toDateStr(endTime);

    if (startStr === endStr) {
      const mins = (endTime.getTime() - startTime.getTime()) / ONE_MINUTE_MS;
      totalMinutes = addArrivalMinutes(startStr, mins, totalMinutes, holidayDetails);
    } else {
      const firstDayEnd = new Date(startTime);
      firstDayEnd.setHours(23, 59, 59, 999);
      const firstDayMins = Math.max(0, (firstDayEnd.getTime() - startTime.getTime()) / ONE_MINUTE_MS);
      totalMinutes = addArrivalMinutes(startStr, firstDayMins, totalMinutes, holidayDetails);

      const lastDayStart = new Date(endTime);
      lastDayStart.setHours(0, 0, 0, 0);
      const lastDayMins = Math.max(0, (endTime.getTime() - lastDayStart.getTime()) / ONE_MINUTE_MS);
      totalMinutes = addDepartureMinutes(endStr, lastDayMins, totalMinutes, holidayDetails);

      const mid = new Date(startTime);
      mid.setHours(0, 0, 0, 0);
      mid.setDate(mid.getDate() + 1); // 从次日开始
      const endDateOnly = new Date(endTime);
      endDateOnly.setHours(0, 0, 0, 0);
      while (mid < endDateOnly) {
        const dateStr = toDateStr(mid);
        totalMinutes = addArrivalMinutes(dateStr, 24 * 60, totalMinutes, holidayDetails);
        mid.setDate(mid.getDate() + 1);
      }
    }
  }

  const totalEffectiveDays = totalMinutes / (24 * 60);
  const completedCycles = Math.floor(totalMinutes / CYCLE_MINUTES);
  const currentCycleMinutes = totalMinutes % CYCLE_MINUTES;
  const currentCycleDays = currentCycleMinutes / (24 * 60);
  const isEligible = completedCycles > 0;
  const nextPaymentDate = isEligible ? estimatePaymentDate(sorted, totalMinutes, completedCycles) : null;
  const paymentSchedule = generatePaymentSchedule(sorted[0].startTime, totalMinutes, completedCycles);

  return { totalEffectiveDays, totalMinutes, completedCycles, currentCycleDays, isEligible, nextPaymentDate, holidayDetails, paymentSchedule };
}

// ========== 测试用例 ==========

let passed = 0, failed = 0;

function assert(name, actual, expected, tolerance = 0.01) {
  const ok = Math.abs(actual - expected) < tolerance;
  if (ok) { console.log(`  ✅ ${name}: ${actual.toFixed(4)} ≈ ${expected}`); passed++; }
  else { console.log(`  ❌ ${name}: 实际=${actual.toFixed(4)} 期望≈${expected}`); failed++; }
}

function assertEq(name, actual, expected) {
  if (actual === expected) { console.log(`  ✅ ${name}: ${actual}`); passed++; }
  else { console.log(`  ❌ ${name}: 实际=${actual} 期望=${expected}`); failed++; }
}

function assertBool(name, actual, expected) {
  if (actual === expected) { console.log(`  ✅ ${name}: ${actual}`); passed++; }
  else { console.log(`  ❌ ${name}: 实际=${actual} 期望=${expected}`); failed++; }
}

function d(dateStr, timeStr = '00:00') { return new Date(`${dateStr}T${timeStr}:00`); }

// ---- 用例 1: 同日到岗离岗（9小时） ----
console.log('\n📋 用例 1: 基础单段（同日到岗离岗 9 小时）');
{
  const r = calculate([{ id: '1', startTime: d('2026-06-06','08:00'), endTime: d('2026-06-06','17:00'), notLeft: false }]);
  assert('totalEffectiveDays', r.totalEffectiveDays, 9/24); // ≈ 0.375
  assertEq('completedCycles', r.completedCycles, 0);
  assertBool('isEligible', r.isEligible, false);
  assert('currentCycleDays', r.currentCycleDays, 9/24);
  assertEq('holidayDetails.length', r.holidayDetails.length, 0);
}

// ---- 用例 2: 跨 26 天普通工作 ----
// 规则：离岗日（非节假日）不计入；7月无节假日
console.log('\n📋 用例 2: 跨天普通工作（7月无节假日，到岗 00:00 起算 26 天）');
{
  // 到岗 7/1 08:00，离岗 7/28 08:00
  // 首日 7/1 08:00→23:59:59 = 960min（精确），中间日 7/2-7/27: 26×1440=37440min，末日 7/28: 480min（不计）
  // 总计 = 960 + 37440 = 38400min = 26.67天，completedCycles=1
  const r = calculate([{ id: '1', startTime: d('2026-07-01','08:00'), endTime: d('2026-07-28','08:00'), notLeft: false }]);
  assert('totalEffectiveDays', r.totalEffectiveDays, 38400 / 1440, 0.01);
  assertEq('completedCycles', r.completedCycles, 1);
  assertBool('isEligible', r.isEligible, true);
  assert('currentCycleDays', r.currentCycleDays, (38400 - 37440) / 1440, 0.01);
}

// ---- 用例 3: 含节假日到岗（国庆 2 倍） ----
console.log('\n📋 用例 3: 含节假日到岗（2 倍）+ 节假日离岗（1 倍）');
{
  // 到岗 10/1 08:00，离岗 10/4 17:00
  // 10-01 到岗(节假日 2x): 960×2 = 1920 min
  // 10-02 中间日(节假日 2x): 1440×2 = 2880 min
  // 10-03 中间日(节假日 2x): 1440×2 = 2880 min
  // 10-04 离岗(非节假日): 不计 = 0 min
  // 总计 = 7680 min = 5.33 天
  const r = calculate([{ id: '1', startTime: d('2026-10-01','08:00'), endTime: d('2026-10-04','17:00'), notLeft: false }]);
  assert('totalEffectiveDays', r.totalEffectiveDays, 7680 / 1440, 0.02);
  assertEq('holidayDetails.length', r.holidayDetails.length, 3);
  const holidayDates = r.holidayDetails.map(h => h.date).sort();
  console.log(`  ℹ️  节假日: ${holidayDates.join(', ')}`);
}

// ---- 用例 4: 含节假日离岗（元旦 1 倍） ----
console.log('\n📋 用例 4: 含节假日离岗（1 倍）');
{
  const r = calculate([{ id: '1', startTime: d('2025-12-31','08:00'), endTime: d('2026-01-01','17:00'), notLeft: false }]);
  // 12-31 到岗(普通): 960 min
  // 01-01 离岗(节假日): 1020 min × 1 = 1020 min
  // 总计 = 960 + 1020 = 1980 min
  assert('totalEffectiveDays', r.totalEffectiveDays, 1980 / 1440);
  const hasHoliday = r.holidayDetails.some(h => h.date === '2026-01-01' && h.multiplier === 1);
  assertBool('元旦离岗节假日', hasHoliday, true);
}

// ---- 用例 5: 多段累计超 26 天 ----
// 规则：每段末日（非节假日）不计入；7月无节假日
console.log('\n📋 用例 5: 多段累计超 26 天（7月，无节假日干扰）');
{
  // 段1: 到岗 7/1 00:00，离岗 7/16 08:00 → 首日1440 + 中间日(7/2-7/15)14×1440=20160 + 末日0 = 21600min = 15天
  // 段2: 到岗 7/17 00:00，离岗 8/1 08:00 → 首日1440 + 中间日(7/18-7/31)14×1440=20160 + 末日0 = 21600min = 15天
  // 总计 = 43200 min = 30 天
  const r = calculate([
    { id: '1', startTime: d('2026-07-01','00:00'), endTime: d('2026-07-16','08:00'), notLeft: false },
    { id: '2', startTime: d('2026-07-17','00:00'), endTime: d('2026-08-01','08:00'), notLeft: false },
  ]);
  assert('totalEffectiveDays', r.totalEffectiveDays, 30.0);
  assertEq('completedCycles', r.completedCycles, 1);
  assertBool('isEligible', r.isEligible, true);
  assert('currentCycleDays', r.currentCycleDays, 4.0);
}

// ---- 用例 6: 暂未离岗 ----
console.log('\n📋 用例 6: 暂未离岗（以当前时间计算）');
{
  const now = new Date();
  const startTime = new Date(now.getTime() - 3 * 24 * 60 * 60 * 1000); // 3天前
  startTime.setHours(8, 0, 0, 0);
  const r = calculate([{ id: '1', startTime, endTime: now, notLeft: true }]);
  assertBool('isEligible', r.isEligible, false);
  assertBool('totalEffectiveDays > 0', r.totalEffectiveDays > 0 ? 1 : 0, 1);
  console.log(`  ℹ️  totalEffectiveDays = ${r.totalEffectiveDays.toFixed(2)}`);
}

// ---- 用例 7: 空输入 ----
console.log('\n📋 用例 7: 空输入');
{
  const r = calculate([]);
  assertEq('totalEffectiveDays', r.totalEffectiveDays, 0);
  assertEq('completedCycles', r.completedCycles, 0);
  assertBool('isEligible', r.isEligible, false);
  assertEq('paymentSchedule.length', r.paymentSchedule.length, 0);
}

// ========== 汇总 ==========
console.log(`\n${'='.repeat(50)}`);
console.log(`📊 测试结果: ${passed} 通过, ${failed} 失败, 共 ${passed + failed} 项`);
console.log('='.repeat(50));

if (failed > 0) {
  console.log('\n❌ 存在失败的用例，请检查！');
  process.exit(1);
} else {
  console.log('\n✅ 所有用例通过！');
}
