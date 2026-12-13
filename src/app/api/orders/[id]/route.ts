import fs from "fs";
import path from "path";
import { NextResponse } from "next/server";
import { getAdminSession } from "@/lib/session-token";
import { getDb, mongoEnabled } from "@/lib/mongo";
import { decryptPii, emailHash, PII_FIELDS } from "@/lib/pii-crypto";
import { sendCancellationOutcomeEmail, sendCancellationRequestEmail, sendShippingUpdateEmail } from "@/lib/email";

const ADMIN_EMAIL = "shane@allremotes.com.au";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

const ORDERS_JSON_PATH = path.resolve(process.cwd(), "orders.json");

type OrderDoc = Record<string, any> & { id: string; updatedAt?: string };

function readOrdersFile(): OrderDoc[] {
  try {
    const raw = fs.readFileSync(ORDERS_JSON_PATH, "utf8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as OrderDoc[]) : [];
  } catch (err: any) {
    if (err?.code === "ENOENT") return [];
    throw err;
  }
}

function writeOrdersFile(orders: OrderDoc[]) {
  fs.writeFileSync(ORDERS_JSON_PATH, JSON.stringify(orders, null, 2) + "\n", "utf8");
}

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id: rawId } = await context.params;
    const id = String(rawId || "").trim();
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    // Order docs carry customer PII — the raw id is enumerable, so non-admin
    // callers must prove ownership with the customer email (same trust level
    // as the /api/orders lookup). Mismatches get a 404, not a 401, so the
    // response never reveals whether an id exists.
    const isAdmin = !!(await getAdminSession(request));
    const email = String(new URL(request.url).searchParams.get("email") || "").trim().toLowerCase();

    if (mongoEnabled()) {
      const db = await getDb();
      const col = db.collection("orders");
      const order = await col.findOne({ id });
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      if (!isAdmin && (!email || String((order as any).customer?.emailHash || "") !== emailHash(email))) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }
      decryptPii(order, PII_FIELDS.order);
      return NextResponse.json(order);
    }

    const orders = readOrdersFile();
    const order = orders.find((o) => o.id === id);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    if (!isAdmin && (!email || String(order?.customer?.email || "").trim().toLowerCase() !== email)) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }
    return NextResponse.json(order);
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to load order", details: err?.message || String(err) },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  if (!(await getAdminSession(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const { id: rawId } = await context.params;
    const id = String(rawId || "").trim();
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") return NextResponse.json({ error: "Invalid body" }, { status: 400 });

    // Strip internal mongo fields and id from the patch fields
    const { _id, id: _id2, ...patchFields } = body;
    const updatedAt = new Date().toISOString();
    const fields = { ...patchFields, updatedAt };

    if (mongoEnabled()) {
      const db = await getDb();
      const col = db.collection("orders");
      const prev = await col.findOne({ id });
      if (!prev) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      const rawRes = await col.findOneAndUpdate(
        { id },
        { $set: fields },
        { returnDocument: 'after' }
      );
      const updated = (rawRes as any)?.value !== undefined ? (rawRes as any).value : rawRes;
      if (!updated) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      decryptPii(updated, PII_FIELDS.order);

      // Email the customer once on a real ->shipped transition. Previously this
      // was fired from the client, which silently dropped every failure.
      // trackingEmailSentAt is shared with the Starshipit poll in GET /api/orders
      // so neither path can double-send. eBay/TEMU notify buyers themselves.
      const POST_SHIP = new Set(["shipped", "delivered", "customer_received"]);
      const transitionedToShipped =
        String(patchFields.status || "").toLowerCase() === "shipped" &&
        !POST_SHIP.has(String(prev.status || "").toLowerCase());
      const channel = String(updated.channel || "").toLowerCase();
      let shippingEmailSent: boolean | undefined;
      let shippingEmailError: string | undefined;
      if (
        transitionedToShipped &&
        channel !== "ebay" &&
        channel !== "temu" &&
        !prev.trackingEmailSentAt &&
        updated.customer?.email
      ) {
        const emailRes = await sendShippingUpdateEmail({
          to: updated.customer.email,
          orderId: id,
          customerName: updated.customer?.fullName || updated.customer?.name || "Customer",
          trackingNumber: updated.trackingNumber || undefined,
          carrier: updated.carrier || undefined,
          status: "Shipped",
          estimatedDelivery: updated.trackingNumber ? undefined : "6-8 business days",
          trackingLink: updated.trackingLink || undefined,
        }).catch((e: any) => ({ success: false, error: e?.message }));
        if (emailRes?.success) {
          shippingEmailSent = true;
          await col.updateOne({ id }, { $set: { trackingEmailSentAt: updatedAt } });
          updated.trackingEmailSentAt = updatedAt;
        } else {
          shippingEmailSent = false;
          shippingEmailError = emailRes?.error || "send failed";
          console.error(`Shipping email failed for ${id}:`, shippingEmailError);
        }
      }
      // Tell the customer once when staff resolve their cancellation request.
      const newCrStatus = String(patchFields.cancellationRequest?.status || "");
      let cancellationEmailSent: boolean | undefined;
      if (
        (prev as any).cancellationRequest?.status === "pending" &&
        (newCrStatus === "approved" || newCrStatus === "rejected") &&
        updated.customer?.email
      ) {
        const res = await sendCancellationOutcomeEmail({
          to: updated.customer.email,
          orderId: id,
          customerName: updated.customer?.fullName || updated.customer?.name || "Customer",
          approved: newCrStatus === "approved",
        }).catch((e: any) => ({ success: false, error: e?.message }));
        cancellationEmailSent = !!(res as any)?.success;
        if (!cancellationEmailSent) console.error(`Cancellation outcome email failed for ${id}:`, (res as any)?.error);
      }
      return NextResponse.json({ ...updated, shippingEmailSent, shippingEmailError, cancellationEmailSent });
    }

    const orders = readOrdersFile();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    const updated = { ...orders[idx], ...fields };
    orders[idx] = updated;
    writeOrdersFile(orders);
    return NextResponse.json(updated);
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to update order", details: err?.message || String(err) },
      { status: 500 }
    );
  }
}

// Customer-initiated cancellation request. Cancellation is never instant:
// staff review the request and process any refund manually. Ownership is
// verified by matching the customer email against the order (same trust
// level as the existing order lookup).
const CANCELLABLE_STATUSES = new Set(["", "pending", "processing", "open", "paid", "hold"]);
const POST_SHIP_STATUSES = new Set(["shipped", "delivered", "customer_received"]);

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  try {
    const { id: rawId } = await context.params;
    const id = String(rawId || "").trim();
    if (!id) return NextResponse.json({ error: "Missing id" }, { status: 400 });

    const body = await request.json().catch(() => null);
    if (!body || body.action !== "requestCancellation") {
      return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
    }
    const email = String(body.email || "").trim().toLowerCase();
    if (!email) return NextResponse.json({ error: "Email is required" }, { status: 400 });
    const note = String(body.note || "").trim().slice(0, 1000);

    if (mongoEnabled()) {
      const db = await getDb();
      const col = db.collection("orders");
      const order = await col.findOne({ id });
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      if (String((order as any).customer?.emailHash || "") !== emailHash(email)) {
        return NextResponse.json({ error: "Order not found" }, { status: 404 });
      }

      const status = String((order as any).status || "").toLowerCase();
      if (status === "cancelled") {
        return NextResponse.json({ error: "This order is already cancelled." }, { status: 409 });
      }
      if (POST_SHIP_STATUSES.has(status) || !CANCELLABLE_STATUSES.has(status)) {
        return NextResponse.json(
          { error: "This order has already shipped and can no longer be cancelled — please follow the standard returns process instead." },
          { status: 409 }
        );
      }

      const existing = (order as any).cancellationRequest;
      if (existing?.status === "pending") {
        return NextResponse.json({ success: true, cancellationRequest: existing });
      }

      const now = new Date().toISOString();
      const cancellationRequest = { status: "pending", requestedAt: now, ...(note ? { note } : {}) };
      await col.updateOne({ id }, { $set: { cancellationRequest, updatedAt: now } });

      decryptPii(order, PII_FIELDS.order);
      const emailRes = await sendCancellationRequestEmail({
        to: ADMIN_EMAIL,
        orderId: id,
        customerName: (order as any).customer?.fullName || (order as any).customer?.name || "Customer",
        customerEmail: (order as any).customer?.email || email,
        total: Number((order as any).pricing?.total) || undefined,
        note: note || undefined,
      }).catch((e: any) => ({ success: false, error: e?.message }));
      if (!(emailRes as any)?.success) {
        console.error(`Cancellation request email failed for ${id}:`, (emailRes as any)?.error);
      }

      return NextResponse.json({ success: true, cancellationRequest });
    }

    const orders = readOrdersFile();
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) return NextResponse.json({ error: "Order not found" }, { status: 404 });
    const order = orders[idx];
    if (String(order?.customer?.email || "").trim().toLowerCase() !== email) {
      return NextResponse.json({ error: "Order not found" }, { status: 404 });
    }

    const status = String(order.status || "").toLowerCase();
    if (status === "cancelled") {
      return NextResponse.json({ error: "This order is already cancelled." }, { status: 409 });
    }
    if (POST_SHIP_STATUSES.has(status) || !CANCELLABLE_STATUSES.has(status)) {
      return NextResponse.json(
        { error: "This order has already shipped and can no longer be cancelled — please follow the standard returns process instead." },
        { status: 409 }
      );
    }

    if (order.cancellationRequest?.status === "pending") {
      return NextResponse.json({ success: true, cancellationRequest: order.cancellationRequest });
    }

    const now = new Date().toISOString();
    const cancellationRequest = { status: "pending", requestedAt: now, ...(note ? { note } : {}) };
    orders[idx] = { ...order, cancellationRequest, updatedAt: now };
    writeOrdersFile(orders);

    const emailRes = await sendCancellationRequestEmail({
      to: ADMIN_EMAIL,
      orderId: id,
      customerName: order.customer?.fullName || order.customer?.name || "Customer",
      customerEmail: order.customer?.email || email,
      total: Number(order?.pricing?.total) || undefined,
      note: note || undefined,
    }).catch((e: any) => ({ success: false, error: e?.message }));
    if (!(emailRes as any)?.success) {
      console.error(`Cancellation request email failed for ${id}:`, (emailRes as any)?.error);
    }

    return NextResponse.json({ success: true, cancellationRequest });
  } catch (err: any) {
    return NextResponse.json(
      { error: "Failed to submit cancellation request", details: err?.message || String(err) },
      { status: 500 }
    );
  }
}
