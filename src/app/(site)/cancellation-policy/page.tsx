import Link from "next/link";
import { ArrowLeft } from "lucide-react";

export default function CancellationPolicyPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-neutral-50 to-white w-full">
      <div className="w-full px-4 py-16 sm:px-6 md:px-8 lg:px-12 xl:px-16">
        <div className="mx-auto w-full max-w-7xl">
          <Link
            href="/"
            className="inline-flex items-center gap-2 rounded-full border border-neutral-200 bg-white/80 px-4 py-2 text-sm font-semibold text-neutral-800 shadow-xs transition hover:bg-neutral-100"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>

          <div className="mt-8 text-center">
            <h1 className="text-3xl font-extrabold tracking-tight text-neutral-900 sm:text-4xl md:text-5xl">
              Cancellation Policy
            </h1>
            <p className="mx-auto mt-4 max-w-2xl text-base sm:text-lg text-neutral-600">
              Orders can only be cancelled before they are shipped — once shipped, the standard returns process applies
            </p>
          </div>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">

            {/* Before Shipping */}
            <section className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 sm:p-8">
              <h2 className="text-xl font-bold text-emerald-900">Before Your Order Is Shipped</h2>
              <p className="mt-3 text-emerald-800">
                You can request a cancellation <strong>at any time before your order is marked as shipped</strong>:
              </p>
              <ul className="mt-4 space-y-2 text-emerald-800">
                <li className="flex items-start gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                  <span><strong>Logged-in customers:</strong> Go to <strong>My Account → Orders</strong> and click <strong>&quot;Request Cancellation&quot;</strong> on the order.</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-emerald-500" />
                  <span><strong>Guest checkout / urgent:</strong> Email <a href="mailto:shane@allremotes.com.au" className="underline hover:text-emerald-900">shane@allremotes.com.au</a> with your order number as soon as possible.</span>
                </li>
              </ul>
              <p className="mt-4 text-emerald-800">
                <strong>All cancellation requests are reviewed and approved manually by our team</strong> — submitting a request does not cancel the order by itself. We will email you the outcome.
              </p>
              <p className="mt-4 text-sm text-emerald-700">
                Orders are picked, packed and dispatched quickly — often the same or next business day. Approval is only possible while the order is still being processed, and cannot be guaranteed once packing has begun. If the order has already shipped when your request is reviewed, it will be declined and the standard returns process will apply instead.
              </p>
            </section>

            {/* After Shipping */}
            <section className="rounded-2xl border border-amber-200 bg-amber-50 p-6 sm:p-8">
              <h2 className="text-xl font-bold text-amber-900">Once Your Order Has Shipped</h2>
              <p className="mt-3 text-amber-800">
                <strong>Orders can no longer be cancelled once they have been shipped.</strong> From that point, the standard{" "}
                <Link href="/return-policy" className="underline hover:text-amber-900">Warranty &amp; Returns procedure</Link>{" "}
                applies instead — you will need to receive the order and then lodge a return claim.
              </p>
              <p className="mt-3 text-sm text-amber-700">
                Returns are subject to the conditions of our Warranty &amp; Returns Policy, including return shipping at the customer&apos;s expense. Refusing delivery does not constitute a cancellation.
              </p>
            </section>

            {/* Refund Deductions */}
            <section className="rounded-2xl border border-red-200 bg-red-50 p-6 sm:p-8 lg:col-span-2">
              <h2 className="text-xl font-bold text-red-900">Refund Amount for Cancelled Orders</h2>
              <p className="mt-3 text-red-800">
                <strong>Refunds for cancelled orders are not for the full amount paid.</strong> Payment gateway processing fees and refund transaction charges are deducted from the refund, and these charges are borne by the customer:
              </p>
              <ul className="mt-4 space-y-2 text-red-800">
                <li className="flex items-start gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />
                  <span><strong>Gateway processing fees</strong> — payment processors do not return their original processing fees when a payment is refunded</span>
                </li>
                <li className="flex items-start gap-3">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />
                  <span><strong>Refund transaction charges</strong> — additional charges imposed by the payment gateway for processing the refund itself</span>
                </li>
              </ul>
              <p className="mt-4 text-sm text-red-700">
                Your refund will therefore be the order total <strong>minus</strong> these non-recoverable charges. Once a cancellation is approved, the refund is <strong>initiated manually by our team</strong> to the original payment method — please allow <strong>5–10 business days</strong> from approval for the funds to appear, depending on your bank or card provider.
              </p>
            </section>

            {/* Consumer Law */}
            <section className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 lg:col-span-2">
              <h2 className="text-xl font-bold text-neutral-900">Your Consumer Rights</h2>
              <p className="mt-3 text-neutral-700">
                Nothing in this policy limits or excludes your rights under the <strong>Australian Consumer Law</strong>. Where a product is faulty, not as described, or otherwise fails to meet a consumer guarantee, you are entitled to the remedies provided by law, and the cancellation deductions above do not apply to those remedies.
              </p>
            </section>

            {/* Contact */}
            <section className="rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 lg:col-span-2">
              <h2 className="text-xl font-bold text-neutral-900">Need Help?</h2>
              <p className="mt-3 text-neutral-700">
                If you have questions about cancelling an order or our policy, contact us:
              </p>
              <div className="mt-4 flex flex-wrap gap-4">
                <a
                  href="mailto:shane@allremotes.com.au"
                  className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-2 text-sm font-semibold text-neutral-800 hover:bg-neutral-100 transition"
                >
                  shane@allremotes.com.au
                </a>
                <Link
                  href="/return-policy"
                  className="inline-flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/10 px-4 py-2 text-sm font-semibold text-accent-dark hover:bg-accent/20 transition"
                >
                  Warranty &amp; Returns Policy →
                </Link>
              </div>
            </section>

          </div>
        </div>
      </div>
    </div>
  );
}
