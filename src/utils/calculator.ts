import { TimeEntry, CalculationResult, HolidayDetail, PaymentItem } from '../types';
import { isHoliday, toDateStr } from './holidays';
import { ONE_DAY_MS, CYCLE_MINUTES } from './formatter';

/** 一分钟的毫秒数 */
const ONE_MINUTE_MS = 60 * 1000;

/**
 * 核心计算：根据工作时间段列表，计算有效工作天数与结算状态
 *
 * 规则：
 * - 到岗日（首日 + 中间日）：普通日计1天，节假日计2天
 * - 离岗日（最后一天）：普通日不计入，节假日计1天
 * - 同一日到岗又离岗：按到岗日处理（计全天）
 */
export function calculate(entries: TimeEntry[]): CalculationResult {
  if (entries.length === 0) {
    return emptyResult();
  }

  const sorted = [...entries].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  let totalMinutes = 0;
  const holidayDetails: HolidayDetail[] = [];

  for (const entry of sorted) {
    const { startTime, endTime } = entry;
    const startStr = toDateStr(startTime);
    const endStr = toDateStr(endTime);

    if (startStr === endStr) {
      // 同一天到岗又离岗：按到岗日处理
      const mins = (endTime.getTime() - startTime.getTime()) / ONE_MINUTE_MS;
      totalMinutes = addArrivalMinutes(startStr, mins, totalMinutes, holidayDetails);
    } else {
      // 跨天
      // 首日（到岗）：从 startTime 到当天 23:59:59.999
      const firstDayEnd = new Date(startTime);
      firstDayEnd.setHours(23, 59, 59, 999);
      const firstDayMins = Math.max(0, (firstDayEnd.getTime() - startTime.getTime()) / ONE_MINUTE_MS);
      totalMinutes = addArrivalMinutes(startStr, firstDayMins, totalMinutes, holidayDetails);

      // 末日（离岗）：从当天 00:00:00 到 endTime
      const lastDayStart = new Date(endTime);
      lastDayStart.setHours(0, 0, 0, 0);
      const lastDayMins = Math.max(0, (endTime.getTime() - lastDayStart.getTime()) / ONE_MINUTE_MS);
      totalMinutes = addDepartureMinutes(endStr, lastDayMins, totalMinutes, holidayDetails);

      // 中间日（到岗）：每个完整 1440 分钟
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

  // 转为天数
  const totalEffectiveDays = totalMinutes / (24 * 60);
  const completedCycles = Math.floor(totalMinutes / CYCLE_MINUTES);
  const currentCycleMinutes = totalMinutes % CYCLE_MINUTES;
  const currentCycleDays = currentCycleMinutes / (24 * 60);
  const isEligible = completedCycles > 0;

  // 下次发薪日
  const nextPaymentDate = isEligible ? estimatePaymentDate(sorted, totalMinutes, completedCycles) : null;

  // 未来发薪计划
  const paymentSchedule = generatePaymentSchedule(sorted[0].startTime, totalMinutes, completedCycles);

  return {
    totalEffectiveDays,
    totalMinutes,
    completedCycles,
    currentCycleDays,
    isEligible,
    nextPaymentDate,
    holidayDetails,
    paymentSchedule,
  };
}

/** 到岗日加分：普通日计1倍，节假日计2倍 */
function addArrivalMinutes(
  dateStr: string,
  minutes: number,
  total: number,
  details: HolidayDetail[],
): number {
  const holiday = isHoliday(dateStr);
  if (holiday) {
    details.push({ date: dateStr, label: '法定节假日到岗', multiplier: 2 });
    return total + minutes * 2;
  }
  return total + minutes;
}

/** 离岗日加分：普通日不计入，节假日计1倍 */
function addDepartureMinutes(
  dateStr: string,
  minutes: number,
  total: number,
  details: HolidayDetail[],
): number {
  const holiday = isHoliday(dateStr);
  if (holiday) {
    details.push({ date: dateStr, label: '法定节假日离岗', multiplier: 1 });
    return total + minutes;
  }
  // 非节假日离岗不计入
  return total;
}

/**
 * 估算下次发薪日
 * 基于已完成的日均有效分钟数，推算达到下一个周期所需日历天数
 */
function estimatePaymentDate(
  entries: TimeEntry[],
  totalMinutes: number,
  completedCycles: number,
): Date {
  const firstStart = entries[0].startTime;
  const lastEnd = entries[entries.length - 1].endTime;
  const calendarDays = Math.max(1, (lastEnd.getTime() - firstStart.getTime()) / ONE_DAY_MS);
  const avgDailyMinutes = totalMinutes / calendarDays;

  // 距离下一个周期还需要的分钟数
  const nextCycleTarget = (completedCycles + 1) * CYCLE_MINUTES;
  const remainingMinutes = nextCycleTarget - totalMinutes + CYCLE_MINUTES; // 发薪日在周期完成后的次日

  // 所需日历天数
  const daysNeeded = remainingMinutes / Math.max(avgDailyMinutes, 1);

  const paymentDate = new Date(firstStart.getTime() + daysNeeded * ONE_DAY_MS);
  paymentDate.setHours(0, 0, 0, 0);
  return paymentDate;
}

/**
 * 生成未来 12 个月发薪计划
 */
function generatePaymentSchedule(
  firstStart: Date,
  totalMinutes: number,
  completedCycles: number,
): PaymentItem[] {
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  // 估算总日历跨度
  const avgDailyMinutes = totalMinutes > 0
    ? totalMinutes / Math.max(1, (Date.now() - firstStart.getTime()) / ONE_DAY_MS)
    : 24 * 60; // 默认每天 1440 分钟

  const schedule: PaymentItem[] = [];

  for (let i = 1; i <= 12; i++) {
    const cycleNum = completedCycles + i;
    const targetMinutes = cycleNum * CYCLE_MINUTES;
    const daysFromStart = targetMinutes / Math.max(avgDailyMinutes, 1);

    const paymentDate = new Date(firstStart.getTime() + (daysFromStart + 1) * ONE_DAY_MS);
    paymentDate.setHours(0, 0, 0, 0);

    let status: PaymentItem['status'] = '预计发放';
    if (paymentDate < now) {
      status = '已过期';
    } else if (i === 1 && totalMinutes < CYCLE_MINUTES) {
      status = 'Pending';
    }

    schedule.push({ cycle: cycleNum, paymentDate, status });
  }

  return schedule;
}

function emptyResult(): CalculationResult {
  return {
    totalEffectiveDays: 0,
    totalMinutes: 0,
    completedCycles: 0,
    currentCycleDays: 0,
    isEligible: false,
    nextPaymentDate: null,
    holidayDetails: [],
    paymentSchedule: [],
  };
}
