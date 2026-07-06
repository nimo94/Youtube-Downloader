import Downloader from '@/components/Downloader';

export default function Home() {
  return (
    <main className="container">
      <header className="header">
        <h1 className="title">FluidYT</h1>
        <p className="subtitle">Download any YouTube video in 4K or MP3</p>
      </header>
      
      <Downloader />
    </main>
  );
}
