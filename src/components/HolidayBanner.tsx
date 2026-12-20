"use client";

// TEMPORARY — Christmas/New Year 2026 closure banner. Remove with src/lib/holiday-notice.ts.
import {
  isHolidayNoticeActive,
  HOLIDAY_NOTICE_HEADING,
  HOLIDAY_NOTICE_MESSAGE,
} from "../lib/holiday-notice";

export default function HolidayBanner() {
  if (!isHolidayNoticeActive()) return null;
  return (
    <div className="bg-red-700 text-white text-center px-4 py-2.5">
      <p className="text-sm sm:text-base font-bold">{HOLIDAY_NOTICE_HEADING}</p>
      <p className="text-xs sm:text-sm mt-0.5">{HOLIDAY_NOTICE_MESSAGE}</p>
    </div>
  );
}
