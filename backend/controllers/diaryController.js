const db = require("../models/db");

function cleanMovie(body) {
    return {
        movieId: typeof body.movieId === "string" ? body.movieId.trim() : "",
        movieTitle: typeof body.movieTitle === "string" ? body.movieTitle.trim() : "",
        posterUrl: typeof body.posterUrl === "string" ? body.posterUrl.trim() : null
    };
}

exports.getWatchedMovies = (req, res) => {
    db.query(
        "SELECT * FROM watched_movies WHERE user_id = ? ORDER BY watched_on DESC, created_at DESC",
        [req.user.id],
        (err, watched) => {
            if (err) return res.status(500).json({ message: "Could not load your movie diary." });
            res.json({ watched });
        }
    );
};

exports.saveWatchedMovie = (req, res) => {
    const { movieId, movieTitle, posterUrl } = cleanMovie(req.body);
    const watchedOn = typeof req.body.watchedOn === "string" ? req.body.watchedOn : "";
    const rating = Number(req.body.rating);
    const reviewText = typeof req.body.reviewText === "string" ? req.body.reviewText.trim() : "";

    if (!movieId || !movieTitle || !/^\d{4}-\d{2}-\d{2}$/.test(watchedOn) || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        return res.status(400).json({ message: "Choose a watched date and a rating from 1 to 5." });
    }

    db.query(
        `INSERT INTO watched_movies (user_id, movie_id, movie_title, movie_poster, watched_on, rating, review_text)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON DUPLICATE KEY UPDATE movie_title = VALUES(movie_title), movie_poster = VALUES(movie_poster), watched_on = VALUES(watched_on), rating = VALUES(rating), review_text = VALUES(review_text)`,
        [req.user.id, movieId, movieTitle, posterUrl, watchedOn, rating, reviewText || null],
        (err) => {
            if (err) {
                console.error("Could not save watched movie:", err);
                return res.status(500).json({ message: "Could not save this diary entry." });
            }
            res.json({ message: "Saved to your movie diary." });
        }
    );
};

exports.deleteWatchedMovie = (req, res) => {
    db.query("DELETE FROM watched_movies WHERE id = ? AND user_id = ?", [req.params.id, req.user.id], (err, result) => {
        if (err) return res.status(500).json({ message: "Could not remove this diary entry." });
        if (!result.affectedRows) return res.status(404).json({ message: "Diary entry not found." });
        res.json({ message: "Diary entry removed." });
    });
};

exports.getFavorites = (req, res) => {
    db.query("SELECT * FROM favorites WHERE user_id = ? ORDER BY created_at DESC", [req.user.id], (err, favorites) => {
        if (err) return res.status(500).json({ message: "Could not load favorites." });
        res.json({ favorites });
    });
};

exports.toggleFavorite = (req, res) => {
    const { movieId, movieTitle, posterUrl } = cleanMovie(req.body);
    if (!movieId || !movieTitle) return res.status(400).json({ message: "Movie details are required." });

    db.query("SELECT id FROM favorites WHERE user_id = ? AND movie_id = ?", [req.user.id, movieId], (err, rows) => {
        if (err) return res.status(500).json({ message: "Could not update favorites." });
        if (rows.length) {
            return db.query("DELETE FROM favorites WHERE id = ?", [rows[0].id], deleteErr => {
                if (deleteErr) return res.status(500).json({ message: "Could not update favorites." });
                res.json({ status: "removed" });
            });
        }
        db.query("INSERT INTO favorites (user_id, movie_id, movie_title, movie_poster) VALUES (?, ?, ?, ?)", [req.user.id, movieId, movieTitle, posterUrl], insertErr => {
            if (insertErr) return res.status(500).json({ message: "Could not update favorites." });
            res.json({ status: "added" });
        });
    });
};
