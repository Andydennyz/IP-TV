CREATE TABLE IF NOT EXISTS playback_reliability_daily (
  observed_day TEXT NOT NULL,
  channel_id TEXT NOT NULL,
  provider_host TEXT NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0 CHECK (attempts >= 0),
  successes INTEGER NOT NULL DEFAULT 0 CHECK (successes >= 0),
  manifest_response_ms_total INTEGER NOT NULL DEFAULT 0 CHECK (manifest_response_ms_total >= 0),
  manifest_response_samples INTEGER NOT NULL DEFAULT 0 CHECK (manifest_response_samples >= 0),
  first_frame_ms_total INTEGER NOT NULL DEFAULT 0 CHECK (first_frame_ms_total >= 0),
  first_frame_samples INTEGER NOT NULL DEFAULT 0 CHECK (first_frame_samples >= 0),
  segment_load_ms_total INTEGER NOT NULL DEFAULT 0 CHECK (segment_load_ms_total >= 0),
  segment_samples INTEGER NOT NULL DEFAULT 0 CHECK (segment_samples >= 0),
  buffering_count INTEGER NOT NULL DEFAULT 0 CHECK (buffering_count >= 0),
  http_error_count INTEGER NOT NULL DEFAULT 0 CHECK (http_error_count >= 0),
  last_success_at INTEGER,
  PRIMARY KEY (observed_day, channel_id, provider_host)
);

CREATE INDEX IF NOT EXISTS playback_reliability_by_day
  ON playback_reliability_daily (observed_day);
