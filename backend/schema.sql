-- CineTracker MySQL schema
-- Run with: mysql -u root -p < backend/schema.sql

CREATE DATABASE IF NOT EXISTS cinetracker
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cinetracker;

CREATE TABLE IF NOT EXISTS users (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  username VARCHAR(50) NOT NULL,
  email VARCHAR(100) NOT NULL,
  password VARCHAR(255) NOT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_users_username (username),
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS wishlist (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  movie_id VARCHAR(20) NOT NULL,
  movie_title VARCHAR(255) NOT NULL,
  movie_poster TEXT NULL,
  PRIMARY KEY (id),
  UNIQUE KEY uq_wishlist_user_movie (user_id, movie_id),
  KEY idx_wishlist_user_id (user_id),
  CONSTRAINT fk_wishlist_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS reviews (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  movie_id VARCHAR(20) NOT NULL,
  rating TINYINT UNSIGNED NOT NULL,
  review_text TEXT NOT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  KEY idx_reviews_movie_created (movie_id, created_at),
  KEY idx_reviews_user_id (user_id),
  CONSTRAINT chk_reviews_rating CHECK (rating BETWEEN 1 AND 5),
  CONSTRAINT fk_reviews_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS watched_movies (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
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
  CONSTRAINT fk_watched_movies_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE IF NOT EXISTS favorites (
  id INT UNSIGNED NOT NULL AUTO_INCREMENT,
  user_id INT UNSIGNED NOT NULL,
  movie_id VARCHAR(20) NOT NULL,
  movie_title VARCHAR(255) NOT NULL,
  movie_poster TEXT NULL,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  UNIQUE KEY uq_favorites_user_movie (user_id, movie_id),
  KEY idx_favorites_user_id (user_id),
  CONSTRAINT fk_favorites_user
    FOREIGN KEY (user_id) REFERENCES users (id)
    ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- Optional development reset (run only when you want to clear all app data):
-- TRUNCATE TABLE reviews;
-- TRUNCATE TABLE wishlist;
-- TRUNCATE TABLE watched_movies;
-- TRUNCATE TABLE favorites;
-- TRUNCATE TABLE users;
