const express = require("express");
const auth = require("../middleware/authMiddleware");
const { getWatchedMovies, saveWatchedMovie, deleteWatchedMovie, getFavorites, toggleFavorite } = require("../controllers/diaryController");

const router = express.Router();
router.get("/watched", auth, getWatchedMovies);
router.post("/watched", auth, saveWatchedMovie);
router.delete("/watched/:id", auth, deleteWatchedMovie);
router.get("/favorites", auth, getFavorites);
router.post("/favorites", auth, toggleFavorite);

module.exports = router;
