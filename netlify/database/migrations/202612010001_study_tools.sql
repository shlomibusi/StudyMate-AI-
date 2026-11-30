CREATE TABLE IF NOT EXISTS study_courses(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,name text NOT NULL);
ALTER TABLE documents ADD COLUMN IF NOT EXISTS course_id uuid REFERENCES study_courses ON DELETE SET NULL;
CREATE TABLE IF NOT EXISTS study_items(id uuid PRIMARY KEY,user_id uuid NOT NULL REFERENCES users ON DELETE CASCADE,document_id uuid NOT NULL REFERENCES documents ON DELETE CASCADE,kind text NOT NULL CHECK(kind IN ('chat','plan','open','openGrade')),payload jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now());
CREATE INDEX IF NOT EXISTS study_items_user_idx ON study_items(user_id,kind,created_at);
CREATE INDEX IF NOT EXISTS study_courses_user_idx ON study_courses(user_id);
