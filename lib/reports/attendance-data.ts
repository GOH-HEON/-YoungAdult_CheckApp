import type { SupabaseClient } from "@supabase/supabase-js";

import type { AttendanceRecordData, MeetingData } from "@/lib/reports/attendance-stats";

type MeetingRow = {
  id: string;
  meeting_date: string;
  meeting_types: { name: string } | null;
};

const PAGE_SIZE = 500;
const MEETING_BATCH_SIZE = 30;

export async function loadAttendanceData(
  supabase: SupabaseClient,
  fromDate: string,
  toDate: string,
  meetingTypeId?: number,
) {
  const meetings: MeetingData[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    let query = supabase
      .from("meetings")
      .select("id, meeting_date, meeting_types(name)")
      .gte("meeting_date", fromDate)
      .lte("meeting_date", toDate);

    if (meetingTypeId) {
      query = query.eq("meeting_type_id", meetingTypeId);
    }

    const { data, error } = await query
      .order("meeting_date")
      .order("id")
      .range(offset, offset + PAGE_SIZE - 1)
      .returns<MeetingRow[]>();

    if (error) {
      throw new Error("출석률에 필요한 모임 목록을 불러오지 못했습니다.", { cause: error });
    }

    meetings.push(...data.map((meeting) => ({
      id: meeting.id,
      meeting_date: meeting.meeting_date,
      meeting_type_name: meeting.meeting_types?.name ?? "미분류",
    })));

    if (data.length < PAGE_SIZE) break;
  }

  const meetingBatches: string[][] = [];
  for (let offset = 0; offset < meetings.length; offset += MEETING_BATCH_SIZE) {
    meetingBatches.push(meetings.slice(offset, offset + MEETING_BATCH_SIZE).map((meeting) => meeting.id));
  }

  const recordBatches = await Promise.all(meetingBatches.map(async (meetingIds) => {
    const records: AttendanceRecordData[] = [];
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await supabase
        .from("attendance_records")
        .select("meeting_id, member_id, status")
        .in("meeting_id", meetingIds)
        .order("meeting_id")
        .order("member_id")
        .range(offset, offset + PAGE_SIZE - 1)
        .returns<AttendanceRecordData[]>();

      if (error) {
        throw new Error("출석률에 필요한 출석 기록을 불러오지 못했습니다.", { cause: error });
      }

      records.push(...data);
      if (data.length < PAGE_SIZE) return records;
    }
  }));

  return { meetings, records: recordBatches.flat() };
}
