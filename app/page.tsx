import SpeedTest from "@/components/SpeedTest";
import { GaugeLogo } from "@/components/icons";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex items-center gap-3">
        <span className="flex size-10 items-center justify-center rounded-xl bg-linear-to-br from-accent to-accent-2 text-xl text-bg">
          <GaugeLogo />
        </span>
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Speed Test</h1>
          <p className="text-sm text-muted">Download, upload, ping and jitter, measured against this site&apos;s own server.</p>
        </div>
      </header>
      <SpeedTest />
      <footer className="pt-2 text-center text-xs text-muted">
        Results depend on your device, network and distance to the server.
      </footer>
    </main>
  );
}
