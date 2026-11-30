import { redirect } from "next/navigation";

/** Alias for /product/[slug] so both paths resolve. */
export default async function ProductsAliasPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  redirect(`/product/${slug}`);
}
