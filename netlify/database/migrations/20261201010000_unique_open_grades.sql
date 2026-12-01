DELETE FROM study_items a USING study_items b WHERE a.kind='openGrade' AND b.kind='openGrade' AND a.user_id=b.user_id AND a.payload->>'item'=b.payload->>'item' AND (a.created_at,a.id)>(b.created_at,b.id);
CREATE UNIQUE INDEX IF NOT EXISTS unique_open_grade ON study_items(user_id,(payload->>'item')) WHERE kind='openGrade';
