"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { DateSeriesPoint, MeetingTypeSeriesPoint } from "@/lib/reports/attendance-stats";

type AttendanceReportChartsProps = {
  dateSeries: DateSeriesPoint[];
  meetingTypeSeries: MeetingTypeSeriesPoint[];
};

type AttendanceUnit = "%" | "명";

function attendanceText(value: unknown, unit: AttendanceUnit) {
  if (typeof value === "number") {
    return `${value}${unit}`;
  }

  const asNumber = Number(value);
  if (Number.isFinite(asNumber)) {
    return `${asNumber}${unit}`;
  }

  return "-";
}

export function DailyAttendanceChart({
  series,
  unit,
  periodLabel,
}: {
  series: { date: string; value: number; trendLine: number }[];
  unit: AttendanceUnit;
  periodLabel?: string;
}) {
  const label = unit === "%" ? "출석률" : "출석 인원";

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-base font-semibold text-slate-900">날짜별 {label}</h3>
      {periodLabel ? <p className="mt-1 text-xs text-slate-500">{periodLabel}</p> : null}
      <div className="mt-4 h-72 w-full">
        {series.length > 0 ? (
          <ResponsiveContainer minWidth={0}>
            <LineChart data={series} margin={{ top: 16, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#d4d4d8" strokeDasharray="3 3" />
              <XAxis dataKey="date" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, unit === "%" ? 100 : "auto"]} allowDecimals={unit === "%"} tickFormatter={(value) => attendanceText(value, unit)} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value) => attendanceText(value, unit)} contentStyle={{ fontSize: 12 }} />
              <Legend wrapperStyle={{ fontSize: 12 }} />
              <Line type="monotone" dataKey="value" name={label} stroke="#111111" strokeWidth={3} dot={{ r: 3 }}>
                <LabelList dataKey="value" position="top" formatter={(value) => attendanceText(value, unit)} fontSize={11} />
              </Line>
              <Line type="linear" dataKey="trendLine" name="추세선" stroke="#737373" strokeDasharray="6 3" dot={false} />
            </LineChart>
          </ResponsiveContainer>
        ) : (
          <p className="pt-8 text-center text-sm text-slate-500">표시할 {label} 데이터가 없습니다.</p>
        )}
      </div>
    </section>
  );
}

export function AverageAttendanceChart({
  title,
  series,
  unit,
  periodLabel,
}: {
  title: string;
  series: { label: string; value: number }[];
  unit: AttendanceUnit;
  periodLabel?: string;
}) {
  const label = unit === "%" ? "출석률" : "평균 출석 인원";

  return (
    <section className="min-w-0 rounded-xl border border-slate-200 bg-white p-4">
      <h3 className="text-base font-semibold text-slate-900">{title}</h3>
      {periodLabel ? <p className="mt-1 text-xs text-slate-500">{periodLabel}</p> : null}
      <div className="mt-4 h-72 w-full">
        {series.length > 0 ? (
          <ResponsiveContainer minWidth={0}>
            <BarChart data={series} margin={{ top: 16, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="#d4d4d8" strokeDasharray="3 3" />
              <XAxis dataKey="label" tick={{ fontSize: 11 }} />
              <YAxis domain={[0, unit === "%" ? 100 : "auto"]} allowDecimals={unit === "%"} tickFormatter={(value) => attendanceText(value, unit)} tick={{ fontSize: 11 }} />
              <Tooltip formatter={(value) => attendanceText(value, unit)} contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="value" name={label} fill="#262626" radius={[8, 8, 0, 0]}>
                <LabelList dataKey="value" position="top" formatter={(value) => attendanceText(value, unit)} fontSize={11} />
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <p className="pt-8 text-center text-sm text-slate-500">표시할 {label} 데이터가 없습니다.</p>
        )}
      </div>
    </section>
  );
}

export function AttendanceReportCharts({ dateSeries, meetingTypeSeries }: AttendanceReportChartsProps) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <DailyAttendanceChart
        series={dateSeries.map(({ date, attendanceRate, trendLine }) => ({ date, value: attendanceRate, trendLine }))}
        unit="%"
      />
      <AverageAttendanceChart
        title="모임별 평균 출석률"
        series={meetingTypeSeries.map(({ meetingType, attendanceRate }) => ({ label: meetingType, value: attendanceRate }))}
        unit="%"
      />
    </div>
  );
}
