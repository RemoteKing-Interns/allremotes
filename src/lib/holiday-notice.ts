// TEMPORARY — Christmas/New Year 2026 closure notice.
// REMOVE after returning (Mon 11 Jan 2027): this file, the banner in
// src/app/(site)/layout.tsx, src/components/HolidayBanner.tsx, the block in
// baseTemplate in src/lib/email.ts, and the reminder banner in the admin page.
// Customer-facing parts auto-hide after the cutoff below as a safety net;
// the admin reminder stays until removed in code (that is the point of it).
export const HOLIDAY_NOTICE_CUTOFF = new Date('2027-01-12T00:00:00+11:00'); // end of reopening day, Melbourne time

export const isHolidayNoticeActive = () => Date.now() < HOLIDAY_NOTICE_CUTOFF.getTime();

export const HOLIDAY_NOTICE_HEADING = '🎄 We wish you a Merry Christmas & a Happy New Year! 🎆';

export const HOLIDAY_NOTICE_MESSAGE =
  'We are closed from 24 December to 11 January. Orders placed before 12 pm on 24 December will be shipped the same day — all other orders will be shipped on Monday 11 January.';
