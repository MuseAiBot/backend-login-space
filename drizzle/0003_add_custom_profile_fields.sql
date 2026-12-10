ALTER TABLE users ADD COLUMN display_name TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN bio TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN location TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN website TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN avatar_color TEXT NOT NULL DEFAULT 'violet';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN avatar_emoji TEXT NOT NULL DEFAULT '';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN cover_style TEXT NOT NULL DEFAULT 'aurora';
--> statement-breakpoint
ALTER TABLE users ADD COLUMN profile_updated_at INTEGER;
