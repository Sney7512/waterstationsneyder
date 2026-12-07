-- TEST-ONLY STAND-IN. This is not the project schema.
-- The team writes the real DDL by hand. These two tables exist only so the API's tests can run.
-- They follow the USER table from the Checkpoint 2 report and the proposed SESSION table, and
-- contain just the columns the API reads and writes (listed in server/README.md).
-- The tests drop and recreate them in a database whose name ends in _test.

DROP TABLE IF EXISTS `session`;
DROP TABLE IF EXISTS `user`;

CREATE TABLE `user` (
  user_id       INT AUTO_INCREMENT PRIMARY KEY,
  username      VARCHAR(30)  NOT NULL UNIQUE,
  email         VARCHAR(254) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role          ENUM('user', 'moderator', 'admin') NOT NULL DEFAULT 'user',
  created_at    DATETIME NOT NULL
);

CREATE TABLE `session` (
  token_hash CHAR(64) PRIMARY KEY,
  user_id    INT NOT NULL,
  created_at DATETIME NOT NULL,
  expires_at DATETIME NOT NULL,
  FOREIGN KEY (user_id) REFERENCES `user` (user_id) ON DELETE CASCADE
);
