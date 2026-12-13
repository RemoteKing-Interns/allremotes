"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Printer } from "lucide-react";
import { getSelectedDymoPrinter } from "../../lib/dymo";

const DYMO_WS_HOSTS = ["https://localhost:41951", "https://127.0.0.1:41951"];
const POLL_MS = 30000;

type DcdPrinter = {
  printerResponse: { name: string; isConnected: boolean; isLocal: boolean };
  rollStatusResponse: { labelsRemaining: number; rollValidity: number } | null;
};

type Status =
  | { kind: "loading" }
  | { kind: "down" }
  | { kind: "ready"; printer: DcdPrinter | null; noneConnected: boolean };

async function fetchDcdPrinters(): Promise<DcdPrinter[] | null> {
  for (const host of DYMO_WS_HOSTS) {
    try {
      const res = await fetch(`${host}/dcd/api/get-printers`, { cache: "no-store" });
      if (res.ok) {
        const data = await res.json();
        return (data?.responseValue as DcdPrinter[]) ?? [];
      }
    } catch {
      // host unreachable — try next
    }
  }
  return null;
}

function shortName(name: string): string {
  // "DYMO LabelWriter 550 Turbo on DYMOLW550T23dedcE" -> "LabelWriter 550 Turbo"
  return name.replace(/^DYMO\s+/i, "").replace(/\s+on\s+\S+$/i, "").trim() || name;
}

export default function PrinterStatusBadge() {
  const [status, setStatus] = useState<Status>({ kind: "loading" });

  useEffect(() => {
    let cancelled = false;
    const check = async () => {
      const printers = await fetchDcdPrinters();
      if (cancelled) return;
      if (!printers) {
        setStatus({ kind: "down" });
        return;
      }
      const selected = getSelectedDymoPrinter();
      const printer =
        printers.find((p) => p.printerResponse.name === selected) ??
        printers.find((p) => p.printerResponse.isConnected) ??
        null;
      setStatus({ kind: "ready", printer, noneConnected: !printers.some((p) => p.printerResponse.isConnected) });
    };
    check();
    const id = setInterval(check, POLL_MS);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, []);

  if (status.kind === "loading") return null;

  let dot = "bg-red-500";
  let text = "Printer unavailable";
  let title = "DYMO Connect service is not running on this computer";

  if (status.kind === "ready") {
    const p = status.printer;
    if (!p || !p.printerResponse.isConnected) {
      dot = "bg-amber-500";
      text = p ? `${shortName(p.printerResponse.name)} offline` : "Printer offline";
      title = "Power on the printer or check its USB/Wi-Fi connection";
    } else {
      const roll = p.rollStatusResponse;
      const hasRoll = roll && roll.rollValidity === 0;
      dot = hasRoll ? "bg-emerald-500" : "bg-amber-500";
      text = `${shortName(p.printerResponse.name)}${hasRoll ? ` · ${roll.labelsRemaining} labels` : " · no roll"}`;
      title = `${p.printerResponse.name} (${p.printerResponse.isLocal ? "USB" : "LAN"})${roll ? ` — ${roll.labelsRemaining} labels remaining` : ""}`;
    }
  }

  return (
    <Link
      href="/admin?tab=printers"
      title={title}
      className="inline-flex items-center gap-2 rounded-lg bg-white px-3 py-2.5 text-sm font-semibold text-neutral-700 shadow-sm ring-1 ring-inset ring-neutral-200 transition-all hover:bg-neutral-50"
    >
      <span className={`h-2 w-2 rounded-full ${dot}`} />
      <Printer className="h-4 w-4 text-neutral-500" />
      <span className="max-w-[220px] truncate">{text}</span>
    </Link>
  );
}
