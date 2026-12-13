import { NextResponse } from "next/server";
import Stripe from "stripe";
import { getAdminSession } from "@/lib/session-token";
import { getDb, mongoEnabled } from "@/lib/mongo";
import { readOrdersFile } from "@/lib/order-create";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Stripe charges the original transaction's fixed fee again on every card
// refund (Pricing Policy §1.4, Oct 2026). A$0.30 for standard AU pricing.
// ponytail: hardcoded for standard pricing — read from a Pricing Agreement if
// the account ever moves to custom/IC+ rates.
const REFUND_FIXED_FEE = 0.3;

// Exact fee data for an order's Stripe payment, so staff can process manual
// refunds without hunting through the Stripe dashboard.
export async function GET(request: Request) {
  if (!(await getAdminSession(request))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  const orderId = new URL(request.url).searchParams.get("orderId")?.trim();
  if (!orderId) return NextResponse.json({ error: "Missing orderId" }, { status: 400 });

  const order: any = mongoEnabled()
    ? await (await getDb()).collection("orders").findOne({ id: orderId })
    : readOrdersFile().find((o) => o.id === orderId);
  if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

  const sessionId = order.payment?.sessionId;
  if (!sessionId) return NextResponse.json({ stripe: false, reason: "No Stripe payment on this order (marketplace or manual order)." });
  if (!process.env.STRIPE_SECRET_KEY) return NextResponse.json({ error: "Stripe is not configured" }, { status: 500 });

  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const session = await stripe.checkout.sessions.retrieve(sessionId, {
      expand: ["payment_intent.latest_charge.balance_transaction"],
    });
    const pi = session.payment_intent as Stripe.PaymentIntent | null;
    const charge = pi?.latest_charge as Stripe.Charge | null | undefined;
    const bt = charge?.balance_transaction as Stripe.BalanceTransaction | null | undefined;
    if (!pi || !charge) return NextResponse.json({ stripe: false, reason: "Payment not completed in Stripe." });

    const amount = charge.amount / 100;
    const alreadyRefunded = charge.amount_refunded / 100;
    // Fee is null until the balance transaction settles (can lag for BNPL).
    const fee = bt ? bt.fee / 100 : null;
    const suggestedRefund = fee === null ? null : Math.max(0, +(amount - alreadyRefunded - fee - REFUND_FIXED_FEE).toFixed(2));

    return NextResponse.json({
      stripe: true,
      amount,
      fee,
      refundFee: REFUND_FIXED_FEE,
      alreadyRefunded,
      suggestedRefund,
      paymentMethod: charge.payment_method_details?.type || null,
      dashboardUrl: `https://dashboard.stripe.com/${session.livemode ? "" : "test/"}payments/${pi.id}`,
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || "Failed to load Stripe payment" }, { status: 502 });
  }
}
