import Link from "next/link";
import { Logo } from "@/components/brand";

export default function LegalLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6">
      <Link href="/" aria-label="Prasaar home" className="mb-8 inline-block">
        <Logo />
      </Link>
      <article className="space-y-4 text-[15px] leading-relaxed [&_h1]:text-2xl [&_h1]:font-semibold [&_h2]:mt-8 [&_h2]:text-lg [&_h2]:font-semibold [&_li]:ml-5 [&_li]:list-disc [&_a]:underline">
        {children}
      </article>
      <p className="mt-12 text-sm text-muted-foreground">
        <Link href="/privacy">Privacy</Link> · <Link href="/terms">Terms</Link> · <Link href="/data-deletion">Data deletion</Link> · Powered by Artors
      </p>
    </div>
  );
}
