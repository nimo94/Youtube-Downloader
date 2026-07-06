'use client';

import { useState } from 'react';
import { Download, Search, Film, Music, AlertCircle } from 'lucide-react';

type Format = {
  itag: number;
  qualityLabel: string;
  bitrate: number;
  mimeType: string;
  hasVideo: boolean;
  hasAudio: boolean;
  contentLength: string;
  container: string;
};

type VideoInfo = {
  title: string;
  thumbnail: string;
  author: string;
  duration: string;
  formats: {
    video: Format[];
    audio: Format[];
  };
};

export default function Downloader() {
  const [url, setUrl] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<VideoInfo | null>(null);
  const [activeTab, setActiveTab] = useState<'video' | 'audio'>('video');
  const [downloadingId, setDownloadingId] = useState<number | null>(null);

  const formatSize = (bytes: string | undefined) => {
    if (!bytes) return 'Unknown size';
    const b = parseInt(bytes, 10);
    if (isNaN(b)) return 'Unknown size';
    if (b < 1024 * 1024) return (b / 1024).toFixed(1) + ' KB';
    return (b / (1024 * 1024)).toFixed(1) + ' MB';
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url) return;

    setIsLoading(true);
    setError(null);
    setInfo(null);

    try {
      const res = await fetch('/api/info', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url })
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || 'Failed to fetch video details');
      }

      setInfo(data);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async (format: Format) => {
    if (!info) return;
    
    setDownloadingId(format.itag);
    
    try {
      // We will trigger a direct download by navigating to the download endpoint
      // This allows the browser to handle the file stream and save dialog
      const sizeText = formatSize(format.contentLength);
      const sizeQuery = sizeText !== 'Unknown size' ? `&size=${encodeURIComponent(sizeText)}` : '';
      const downloadUrl = `/api/download?url=${encodeURIComponent(url)}&itag=${format.itag}${sizeQuery}`;
      window.location.href = downloadUrl;
    } catch (err: any) {
      setError(err.message || 'Download failed');
    } finally {
      // Remove loading state after a small delay
      setTimeout(() => setDownloadingId(null), 3000);
    }
  };

  return (
    <div className="glass-panel">
      <form onSubmit={handleSearch} className="input-group">
        <input
          type="url"
          placeholder="Paste YouTube link here..."
          className="input"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          required
        />
        <button type="submit" className="btn" disabled={isLoading}>
          {isLoading ? <div className="spinner" /> : <Search size={20} />}
          {isLoading ? 'Scanning...' : 'Scan'}
        </button>
      </form>

      {error && (
        <div className="error-message">
          <AlertCircle size={20} style={{ display: 'inline', marginRight: '8px', verticalAlign: 'middle' }} />
          {error}
        </div>
      )}

      {info && (
        <div className="result-card">
          <div className="video-info">
            <div className="thumbnail-container">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={info.thumbnail} alt={info.title} className="thumbnail" />
            </div>
            <div className="video-details">
              <h2 className="video-title">{info.title}</h2>
              <div className="video-meta">
                <span>{info.author}</span>
                <span>•</span>
                <span>{info.duration}</span>
              </div>
            </div>
          </div>

          <div>
            <div className="tabs">
              <button 
                className={`tab ${activeTab === 'video' ? 'active' : ''}`}
                onClick={() => setActiveTab('video')}
              >
                <Film size={18} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                Video
              </button>
              <button 
                className={`tab ${activeTab === 'audio' ? 'active' : ''}`}
                onClick={() => setActiveTab('audio')}
              >
                <Music size={18} style={{ display: 'inline', marginRight: '6px', verticalAlign: 'middle' }} />
                Audio
              </button>
            </div>

            <div className="format-list">
              {info.formats[activeTab].map((format) => (
                <div key={format.itag} className="format-item">
                  <div className="format-details">
                    <span className="format-quality">
                      {activeTab === 'video' ? format.qualityLabel : 'High Quality Audio'}
                      {format.hasVideo && !format.hasAudio && (
                        <span style={{ fontSize: '0.75rem', color: '#fbbf24', marginLeft: '8px' }}>
                          (4K/1080p will be merged with audio)
                        </span>
                      )}
                    </span>
                    <span className="format-meta">
                      {format.container.toUpperCase()} • {formatSize(format.contentLength)}
                    </span>
                  </div>
                  <button 
                    className="btn btn-small"
                    onClick={() => handleDownload(format)}
                    disabled={downloadingId === format.itag}
                  >
                    {downloadingId === format.itag ? (
                      <div className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }} />
                    ) : (
                      <Download size={16} />
                    )}
                    {downloadingId === format.itag ? 'Preparing...' : 'Download'}
                  </button>
                </div>
              ))}
              
              {info.formats[activeTab].length === 0 && (
                <div style={{ textAlign: 'center', color: '#94a3b8', padding: '2rem 0' }}>
                  No formats available for this selection.
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
