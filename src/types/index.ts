/** 工作时间段条目 */
export interface TimeEntry {
  id: string;
  startTime: Date;
  endTime: Date;
  notLeft: boolean; // 是否暂未离岗
}

/** 节假日明细 */
export interface HolidayDetail {
  date: string;       // YYYY-MM-DD
  label: string;      // 节日名称
  multiplier: number; // 倍数（1 或 2）
}

/** 发薪计划项 */
export interface PaymentItem {
  cycle: number;       // 第几周期
  paymentDate: Date;   // 预计发薪日
  status: '预计发放' | '已过期' | 'Pending';
}

/** 计算结果 */
export interface CalculationResult {
  totalEffectiveDays: number;      // 累计有效工作天数
  totalMinutes: number;            // 累计有效分钟数
  completedCycles: number;         // 已完成周期数
  currentCycleDays: number;        // 当前周期天数（保留2位小数）
  isEligible: boolean;             // 是否达到发放条件
  nextPaymentDate: Date | null;    // 下次发薪日
  holidayDetails: HolidayDetail[]; // 涉及的节假日明细
  paymentSchedule: PaymentItem[];  // 未来12个月发薪计划
}
