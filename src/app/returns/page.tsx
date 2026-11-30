import type { Metadata } from "next";
import Link from "next/link";
import { PolicyPage } from "@/components/policy-page";

export const metadata: Metadata = {
  title: "90-Day Free Returns Policy",
  description:
    "Change your mind within 90 days of delivery for a full refund. Free prepaid returns from anywhere in the UK on all refurbished TechStairs devices.",
  alternates: { canonical: "/returns" },
};

export default function ReturnsPage() {
  return (
    <PolicyPage
      eyebrow="Returns"
      title="90-day free returns"
      intro="Not quite right? Send it back within 90 days of delivery for a full refund – no questions asked, and we cover the postage."
      updated="29 November 2026"
    >
      <h2>The short version</h2>
      <ul>
        <li>You have <strong>90 days from the day your order is delivered</strong> to return it for any reason.</li>
        <li>Returns are <strong>free</strong> from UK addresses – we email you a prepaid, tracked label.</li>
        <li>We refund the full price you paid, including any delivery charge, to your original payment method.</li>
        <li>Refunds are issued within <strong>14 days</strong> of us receiving your return (usually within 3 working days).</li>
      </ul>

      <h2>How to return an item</h2>
      <ol>
        <li>
          Email <a href="mailto:contact@techstairs.co.uk">contact@techstairs.co.uk</a> with your order number and the item you&apos;re
          returning. Telling us why helps us improve, but it&apos;s optional.
        </li>
        <li>We&apos;ll reply within one working day with a returns authorisation number and prepaid label.</li>
        <li>
          Pack the device securely – the original TechStairs box is ideal – with its charger and any accessories that came with it.
        </li>
        <li>Drop it off at any Post Office or book a free collection using the label provided.</li>
      </ol>

      <h2>Before you send it back</h2>
      <ul>
        <li>
          <strong>Remove activation locks.</strong> Sign out of Find My (Apple ID), Google account / FRP, Samsung account and any
          BIOS or firmware passwords. We can&apos;t process a refund for a locked device until the lock is removed.
        </li>
        <li>Back up and erase your personal data. We securely wipe every returned device, but you should remove your data first.</li>
        <li>Remove SIM and memory cards.</li>
      </ul>

      <h2>Condition of returned items</h2>
      <p>
        You can handle and use the device as you would in a shop to check it works for you. If a returned device has damage
        beyond that (for example a cracked screen, liquid damage or missing parts that were supplied with it), we may reduce
        your refund to reflect the loss in value, as permitted by the Consumer Contracts Regulations 2013. We&apos;ll always send
        you photos and explain any deduction before making it.
      </p>

      <h2>Faulty items</h2>
      <p>
        If your device is faulty, you don&apos;t need to rely on this returns policy. Under the Consumer Rights Act 2015 you can
        reject a faulty item for a full refund within 30 days, and you are also covered by our{" "}
        <Link href="/terms#warranty">12-month warranty</Link> for repair, replacement or refund. Contact us and we&apos;ll arrange a free
        collection.
      </p>

      <h2>Your statutory rights</h2>
      <p>
        Our 90-day returns promise is in addition to – and does not affect – your legal rights, including your 14-day right to
        cancel an online purchase under the Consumer Contracts (Information, Cancellation and Additional Charges) Regulations
        2013 and your rights under the Consumer Rights Act 2015.
      </p>

      <h2>Exceptions</h2>
      <ul>
        <li>Items returned more than 90 days after delivery (faulty items are still covered by our warranty).</li>
        <li>In-ear audio products with a broken hygiene seal may only be returned if faulty, unless unopened.</li>
        <li>Orders placed by businesses may be subject to separate trade terms.</li>
      </ul>

      <h2>Questions?</h2>
      <p>
        Email <a href="mailto:contact@techstairs.co.uk">contact@techstairs.co.uk</a> or call{" "}
        <a href="tel:+447342818122">07342 818122</a> – we reply Monday to Friday, 9am–5:30pm.
      </p>
    </PolicyPage>
  );
}
