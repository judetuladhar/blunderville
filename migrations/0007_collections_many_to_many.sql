ALTER TABLE saved_studies ADD COLUMN is_recent INTEGER NOT NULL DEFAULT 0 CHECK (is_recent IN (0, 1));

CREATE TABLE collection_items (
	collection_id TEXT NOT NULL REFERENCES study_folders(id) ON DELETE CASCADE,
	study_id TEXT NOT NULL REFERENCES saved_studies(id) ON DELETE CASCADE,
	added_at TEXT NOT NULL,
	PRIMARY KEY (collection_id, study_id)
);

CREATE INDEX idx_collection_items_study ON collection_items(study_id);

INSERT OR IGNORE INTO collection_items (collection_id, study_id, added_at)
SELECT folder_id, id, updated_at
FROM saved_studies
WHERE folder_id IS NOT NULL;
