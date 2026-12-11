BEGIN;

-- Personal in-app notifications shown in the top-bar bell.
CREATE TABLE IF NOT EXISTS notifications (
    notification_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    user_id BIGINT NOT NULL REFERENCES app_users(user_id) ON DELETE CASCADE,
    category VARCHAR(40) NOT NULL DEFAULT 'general',
    title VARCHAR(180) NOT NULL,
    body TEXT,
    tab VARCHAR(80),
    is_read BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_notifications_user_unread
ON notifications(user_id, is_read, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notifications_created
ON notifications(created_at DESC);

COMMIT;
