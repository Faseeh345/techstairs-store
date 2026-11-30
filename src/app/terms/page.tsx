import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policy-page";

export const metadata: Metadata = {
  title: "Terms & Conditions and 12-Month Warranty",
  description:
    "The terms that apply when you buy refurbished tech from TechStairs, including our 12-month warranty, grading, delivery and your UK consumer rights.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <PolicyPage
      eyebrow="Legal"
      title="Terms & conditions"
      intro="Plain-English terms for buying professionally refurbished devices from TechStairs."
      updated="29 November 2026"
    >
      <h2>1. About us</h2>
      <p>
        techstairs.co.uk is operated by TechStairs (&ldquo;we&rdquo;, &ldquo;us&rdquo;). Registered company details: [Company name],
        registered in England and Wales, company number [00000000], registered office [address]. VAT number [GB000000000]. You
        can contact us at <a href="mailto:contact@techstairs.co.uk">contact@techstairs.co.uk</a> or
        on <a href="tel:+447342818122">07342 818122</a>.
      </p>

      <h2>2. Refurbished products and grading</h2>
      <p>
        All products are pre-owned and professionally refurbished. Every device is tested across 40+ checkpoints, data-wiped and
        reset before sale. Cosmetic condition is described using our grades:
      </p>
      <ul>
        <li><strong>Pristine</strong> – no visible signs of use; battery at least 90% of original capacity.</li>
        <li><strong>Good</strong> – light signs of use invisible at arm&apos;s length; battery at least 85%.</li>
        <li><strong>Fair</strong> – visible signs of use that don&apos;t affect function; battery at least 80%.</li>
      </ul>
      <p>
        Grades describe appearance only – all devices are fully functional. Product images may be representative; the
        variant you select (storage, colour and condition) is what you receive. Accessories may be compatible third-party
        items rather than original manufacturer parts unless stated.
      </p>

      <h2>3. Prices and payment</h2>
      <p>
        Prices are shown in pounds sterling (GBP) and include VAT where applicable. Many refurbished goods are sold under the
        VAT margin scheme, in which case VAT is not shown separately on your invoice. Payment is taken securely by Stripe when
        you place your order; we never see or store your full card details. If a price is clearly wrong because of an error,
        we will contact you before dispatch and you may cancel for a full refund.
      </p>

      <h2>4. Your order</h2>
      <p>
        Your order is accepted when we email you to confirm dispatch. If an item becomes unavailable after you pay, we will
        refund you in full within 14 days.
      </p>

      <h2>5. Delivery</h2>
      <p>
        We offer free tracked delivery to UK mainland addresses, usually dispatched the next working day. Delivery estimates are
        not guaranteed. Risk passes to you on delivery.
      </p>

      <h2>6. Returns and cancellation</h2>
      <p>
        You can return any item within 90 days of delivery for a full refund – see our{" "}
        <Link href="/returns">90-day returns policy</Link>. This is in addition to your statutory 14-day right to cancel under the
        Consumer Contracts Regulations 2013.
      </p>

      <h2 id="warranty">7. Our 12-month warranty</h2>
      <p>Every device comes with a 12-month TechStairs warranty starting on the date of delivery. It covers:</p>
      <ul>
        <li>Hardware faults arising under normal use, including screens, keyboards, ports, cameras and logic boards.</li>
        <li>Battery health falling below 80% of original capacity within the warranty period.</li>
        <li>Free collection and return delivery for warranty repairs anywhere in the UK.</li>
      </ul>
      <p>If a fault is confirmed, we will repair or replace the device, or – if neither is possible – refund you. The warranty does not cover:</p>
      <ul>
        <li>Accidental damage, liquid damage, or damage from misuse.</li>
        <li>Repairs or modifications carried out by anyone other than TechStairs.</li>
        <li>Software issues caused by third-party apps, or loss of data (please keep backups).</li>
        <li>Normal cosmetic wear after delivery.</li>
      </ul>
      <p>
        To make a claim, email <a href="mailto:contact@techstairs.co.uk">contact@techstairs.co.uk</a> with your order number and a
        description of the fault.
      </p>

      <h2>8. Your statutory rights</h2>
      <p>
        Nothing in these terms affects your legal rights. Under the Consumer Rights Act 2015, goods must be as described, fit
        for purpose and of satisfactory quality, taking into account that they are refurbished. You can reject faulty goods
        within 30 days for a full refund; after that you are entitled to a repair or replacement, and then a price reduction or
        refund if that fails. Advice is available from{" "}
        <a href="https://www.citizensadvice.org.uk" rel="noopener noreferrer" target="_blank">Citizens Advice</a>.
      </p>

      <h2>9. Data and privacy</h2>
      <p>
        We use your personal data only to process your order, provide support and meet our legal obligations, in line with
        UK GDPR and the Data Protection Act 2018. We never sell your data.
      </p>

      <h2>10. Liability</h2>
      <p>
        We are responsible for loss or damage you suffer that is a foreseeable result of us breaking these terms or failing to
        use reasonable care and skill. We are not responsible for business losses or loss of data. We do not exclude liability
        where it would be unlawful to do so, including for death or personal injury caused by our negligence.
      </p>

      <h2>11. Complaints and governing law</h2>
      <p>
        If something goes wrong, contact us first and we&apos;ll do our best to fix it quickly. These terms are governed by the law
        of England and Wales. If you live in Scotland or Northern Ireland you may also bring proceedings in your local courts.
      </p>
    </PolicyPage>
  );
}
