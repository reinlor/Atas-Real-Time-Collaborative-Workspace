interface PlaceholderPageProps {
  title: string;
}

export default function PlaceholderPage({ title }: PlaceholderPageProps) {
  return (
    <section className="mx-auto w-full max-w-4xl rounded-2xl border border-white/10 bg-surface p-6 text-primary shadow-lg sm:p-8">
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-sm text-secondary">This page is pending migration.</p>
    </section>
  );
}
