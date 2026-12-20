import React from "react";
import Header from "../../components/Header";
import Footer from "../../components/Footer";
import MaintenanceGate from "../../components/MaintenanceGate";
import AnalyticsTracker from "../../components/AnalyticsTracker";
import HolidayBanner from "../../components/HolidayBanner"; // TEMPORARY — remove with src/lib/holiday-notice.ts

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <MaintenanceGate>
      <div className="min-h-screen flex flex-col">
        <HolidayBanner />
        <Header />
        <main className="flex-1 min-w-0">{children}</main>
        <Footer />
      </div>
      <AnalyticsTracker />
    </MaintenanceGate>
  );
}

