-- Read-only account for the DB checks in tests (src/db). Runs once, when the MariaDB container is first created.
-- Local throwaway database: the password is public on purpose and lives in .env.example, like the root one in
-- docker-compose.yml. SELECT only, so a test can read what the app stored but never change it.
-- The image runs this in bootstrap mode, where grant tables load only after FLUSH PRIVILEGES.
USE mysql;
FLUSH PRIVILEGES;
GRANT SELECT ON toolshop.* TO 'qa_readonly'@'%' IDENTIFIED BY 'readonly-local';
FLUSH PRIVILEGES;
