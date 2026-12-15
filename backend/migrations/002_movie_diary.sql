-- Run this once for an existing CineTracker database.
USE cinetracker;

CREATE TABLE IF NOT EXISTS watched_movies (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  -- Must match the existing users.id column, which is a signed INT.
  user_id INT NOT NULL,
  movie_id VARCHAR(20) NOT NULL,
  movie_title VARCHAR(255) NOT NULL,
  movie_poster TEXT NULL,
  watched_on DATE NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  review_text TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_watched_movies_user_movie (user_id, movie_id),
  KEY idx_watched_movies_user_date (user_id, watched_on),
  CONSTRAINT chk_watched_movies_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_watched_movies_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS favorites (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  -- Must match the existing users.id column, which is a signed INT.
  user_id INT NOT NULL,
  movie_id VARCHAR(20) NOT NULL,
  movie_title VARCHAR(255) NOT NULL,
  movie_poster TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_favorites_user_movie (user_id, movie_id),
  KEY idx_favorites_user_id (user_id),
  CONSTRAINT fk_favorites_user FOREIGN KEY (user_id) REFERENCES users (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
