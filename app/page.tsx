import SpeedTest from "@/components/SpeedTest";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10 sm:py-14">
      <header>
        <h1 className="text-2xl font-semibold tracking-tight">Speed Test</h1>
        <p className="mt-1 text-sm text-zinc-400">
          Download, upload, ping and jitter, measured against this site&apos;s own server.
        </p>
      </header>
      <SpeedTest />
    </main>
  );
}
