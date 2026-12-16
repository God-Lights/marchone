-- 0005: The app was reduced to GL Account login only.
-- Drop every table that is not login-related. Login-related tables are kept:
-- "user", session, account, verification, passkey, gl_link.
PRAGMA defer_foreign_keys = true;

DROP TABLE IF EXISTS quest_progress;
DROP TABLE IF EXISTS push_sub;
DROP TABLE IF EXISTS postcard;
DROP TABLE IF EXISTS stamp;
DROP TABLE IF EXISTS companion;
DROP TABLE IF EXISTS camp_item;
DROP TABLE IF EXISTS meal;
DROP TABLE IF EXISTS txn;
DROP TABLE IF EXISTS wallet;
DROP TABLE IF EXISTS traveler;
DROP TABLE IF EXISTS leg;
DROP TABLE IF EXISTS journey;
