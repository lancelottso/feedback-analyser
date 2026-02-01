CREATE TABLE IF NOT EXISTS feedback (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  content TEXT NOT NULL,
  sentiment TEXT,
  category TEXT,
  urgency TEXT,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX idx_sentiment ON feedback(sentiment);
CREATE INDEX idx_category ON feedback(category);
CREATE INDEX idx_created_at ON feedback(created_at);