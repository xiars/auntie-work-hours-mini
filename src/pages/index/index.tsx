import { useState, useCallback } from 'react'
import Taro, { useShareAppMessage, useShareTimeline } from '@tarojs/taro'
import { View, Text, Picker, Switch, Button } from '@tarojs/components'
import { calculate } from '../../utils/calculator'
import { formatDays, formatDate, formatDateTime } from '../../utils/formatter'
import type { TimeEntry, CalculationResult, PaymentItem } from '../../types'
import './index.scss'

/** 将日期字符串和时间字符串合并为 Date */
const mergeDateTime = (dateStr: string, timeStr: string): Date => {
  return new Date(`${dateStr}T${timeStr}:00`)
}

/** 获取今天的日期字符串 YYYY-MM-DD */
const todayStr = (): string => {
  const d = new Date()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

/** 获取当前时间字符串 HH:mm */
const nowTimeStr = (): string => {
  const d = new Date()
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
}

/** 默认一周后的日期 */
const weekLaterDateStr = (): string => {
  const d = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${d.getFullYear()}-${m}-${day}`
}

interface EntryState {
  id: string
  startDate: string
  startTime: string
  endDate: string
  endTime: string
  notLeft: boolean
}

const createInitialEntry = (): EntryState => ({
  id: `entry-${Date.now()}`,
  startDate: todayStr(),
  startTime: nowTimeStr(),
  endDate: weekLaterDateStr(),
  endTime: nowTimeStr(),
  notLeft: false,
})

const Index = () => {
  const [entries, setEntries] = useState<EntryState[]>([createInitialEntry()])
  const [result, setResult] = useState<CalculationResult | null>(null)

  // 启用分享给朋友
  useShareAppMessage(() => ({
    title: '阿姨工时计算器',
    path: '/pages/index/index',
  }))

  // 启用分享到朋友圈
  useShareTimeline(() => ({
    title: '阿姨工时计算器 - 简洁记录·智能计算·轻松掌握',
  }))

  const addEntry = () => {
    setEntries([...entries, createInitialEntry()])
  }

  const removeEntry = (id: string) => {
    if (entries.length <= 1) return
    setEntries(entries.filter(e => e.id !== id))
  }

  const updateEntry = (id: string, patch: Partial<EntryState>) => {
    setEntries(entries.map(e => (e.id === id ? { ...e, ...patch } : e)))
  }

  const handleCalculate = useCallback(() => {
    const timeEntries: TimeEntry[] = []

    for (let i = 0; i < entries.length; i++) {
      const e = entries[i]
      if (!e.startDate || !e.startTime) {
        Taro.showToast({ title: `请填写第${i + 1}段的到岗时间`, icon: 'none' })
        return
      }

      const startTime = mergeDateTime(e.startDate, e.startTime)
      let endTime: Date

      if (e.notLeft) {
        endTime = new Date()
      } else {
        if (!e.endDate || !e.endTime) {
          Taro.showToast({ title: `请填写第${i + 1}段的离岗时间`, icon: 'none' })
          return
        }
        endTime = mergeDateTime(e.endDate, e.endTime)
      }

      if (!e.notLeft && endTime <= startTime) {
        Taro.showToast({ title: `第${i + 1}段离岗时间必须晚于到岗时间`, icon: 'none' })
        return
      }

      timeEntries.push({ id: e.id, startTime, endTime, notLeft: e.notLeft })
    }

    setResult(calculate(timeEntries))
  }, [entries])

  return (
    <View className='container'>
      <View className='header'>
        <Text className='title'>阿姨工时计算器</Text>
        <Text className='subtitle'>简洁记录 · 智能计算 · 轻松掌握</Text>
      </View>

      <View className='content'>
        {entries.map((entry, idx) => (
          <View key={entry.id} className='time-entry'>
            <View className='entry-header'>
              <Text className='entry-label'>时间段 {idx + 1}</Text>
              {entries.length > 1 && (
                <Button className='btn-remove' size='mini' onClick={() => removeEntry(entry.id)}>
                  删除
                </Button>
              )}
            </View>

            <View className='field-row'>
              <View className='field'>
                <Text className='field-label'>到岗日期</Text>
                <Picker mode='date' value={entry.startDate} onChange={e => updateEntry(entry.id, { startDate: e.detail.value })}>
                  <View className='picker-value'>{entry.startDate}</View>
                </Picker>
              </View>
              <View className='field'>
                <Text className='field-label'>到岗时间</Text>
                <Picker mode='time' value={entry.startTime} onChange={e => updateEntry(entry.id, { startTime: e.detail.value })}>
                  <View className='picker-value'>{entry.startTime}</View>
                </Picker>
              </View>
            </View>

            <View className={`field-row ${entry.notLeft ? 'disabled' : ''}`}>
              <View className='field'>
                <Text className='field-label'>离岗日期</Text>
                <Picker mode='date' value={entry.endDate} disabled={entry.notLeft} onChange={e => updateEntry(entry.id, { endDate: e.detail.value })}>
                  <View className='picker-value'>{entry.notLeft ? '--' : entry.endDate}</View>
                </Picker>
              </View>
              <View className='field'>
                <Text className='field-label'>离岗时间</Text>
                <Picker mode='time' value={entry.endTime} disabled={entry.notLeft} onChange={e => updateEntry(entry.id, { endTime: e.detail.value })}>
                  <View className='picker-value'>{entry.notLeft ? '--' : entry.endTime}</View>
                </Picker>
              </View>
            </View>

            <View className='switch-row'>
              <Text className='field-label'>暂未离岗</Text>
              <Switch
                checked={entry.notLeft}
                onChange={e => {
                  const notLeft = e.detail.value
                  updateEntry(entry.id, { notLeft })
                }}
                color='#3498db'
              />
            </View>
          </View>
        ))}

        <Button className='btn-add' onClick={addEntry}>+ 添加工作时间段</Button>
        <Button className='btn-calculate' onClick={handleCalculate}>计算工作时间</Button>

        <View className='precision-note'>
          <Text>系统计算工作时间，结算周期为26天，结果显示为天并保留两位小数。</Text>
        </View>

        <View className='rules'>
          <Text className='rules-title'>说明</Text>
          <Text className='rules-item'>· 每 26天 结一次工资</Text>
          <Text className='rules-item'>· 支持多段到岗离岗时间录入，累计计算有效工作时间</Text>
          <Text className='rules-item'>· 计算结果统一显示为天，并保留两位小数</Text>
          <Text className='rules-item'>· 非法定节假日的离岗日不计入工作时间</Text>
          <Text className='rules-item'>· 国家法定节假日到岗一天按两天计算</Text>
          <Text className='rules-item'>· 国家法定节假日离岗一天按一天计算</Text>
          <Text className='rules-item'>· 累计有效工作时间不满26天，工资发放状态为Pending</Text>
        </View>

        {result && <ResultSection result={result} />}
      </View>
    </View>
  )
}

/** 结果展示区域 */
const ResultSection = ({ result }: { result: CalculationResult }) => {
  const { totalEffectiveDays, completedCycles, currentCycleDays, isEligible, nextPaymentDate, holidayDetails, paymentSchedule } = result

  return (
    <View className='result'>
      <Text className='result-header'>工资发放预估结果</Text>

      <View className='result-item'>
        <Text className='result-label'>累计有效工作时间(天)</Text>
        <Text className='result-value'>{formatDays(totalEffectiveDays)}</Text>
      </View>

      <View className='result-item'>
        <Text className='result-label'>已完成结算周期</Text>
        <Text className='result-value'>{completedCycles}</Text>
      </View>

      <View className='result-item'>
        <Text className='result-label'>当前周期累计(天)</Text>
        <Text className='result-value'>{formatDays(currentCycleDays)}</Text>
      </View>

      <View className='result-item'>
        <Text className='result-label'>工资发放状态</Text>
        <Text className={`result-value ${isEligible ? 'approved' : 'pending'}`}>
          {isEligible ? '批准发放' : 'Pending (不满26天)'}
        </Text>
      </View>

      {nextPaymentDate && (
        <View className='result-item'>
          <Text className='result-label'>下次发放时间</Text>
          <Text className='result-value'>{formatDateTime(nextPaymentDate)}</Text>
        </View>
      )}

      {paymentSchedule.length > 0 && (
        <View className='schedule'>
          <Text className='result-header'>未来12个月发薪日预估</Text>
          {paymentSchedule.map((item: PaymentItem) => (
            <View key={item.cycle} className='schedule-row'>
              <Text className='schedule-cell'>第{item.cycle}周期</Text>
              <Text className='schedule-cell'>{formatDate(item.paymentDate)}</Text>
              <Text className={`schedule-cell ${item.status === '已过期' || item.status === 'Pending' ? 'pending' : 'approved'}`}>
                {item.status}
              </Text>
            </View>
          ))}
        </View>
      )}

      <View className='holiday-list'>
        {holidayDetails.length > 0 ? (
          <>
            <Text className='holiday-title'>涉及的法定节假日:</Text>
            {holidayDetails.map((d, i) => (
              <Text key={i} className='holiday-item'>
                {d.date} — {d.label}（算{d.multiplier}天）
              </Text>
            ))}
          </>
        ) : (
          <Text className='holiday-title'>期间无国家法定节假日</Text>
        )}
      </View>
    </View>
  )
}

export default Index
