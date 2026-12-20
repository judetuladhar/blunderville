ALTER TABLE users ADD COLUMN chesstempo_username TEXT;
ALTER TABLE users ADD COLUMN chesstempo_ratings_json TEXT NOT NULL DEFAULT '{}';
