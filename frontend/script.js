const BASE_URL = `http://${window.location.hostname || "localhost"}:5000`;
const OMDB = "https://www.omdbapi.com/?apikey=76d2d268";
const TOKEN_KEY = "cineTrackerSessionToken";
const state = { user: null };

const $ = id => document.getElementById(id);
const escapeHtml = value => String(value ?? "").replace(/[&<>'"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" })[c]);

function api(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = sessionStorage.getItem(TOKEN_KEY);
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return fetch(`${BASE_URL}${path}`, { credentials: "include", ...options, headers });
}

function loading(show, message = "Loading…") {
  $("loadingSpinner").querySelector("p").textContent = message;
  $("loadingSpinner").classList.toggle("hidden", !show);
}

function showAlert(message, type = "info") {
  const id = `alert-${Date.now()}`;
  $("alertContainer").insertAdjacentHTML("beforeend", `<div class="alert alert-${type}" id="${id}" role="alert"><span>${escapeHtml(message)}</span><button class="alert-close" type="button" aria-label="Dismiss" onclick="dismissAlert('${id}')">&times;</button></div>`);
  $("alertContainer").classList.remove("hidden");
  setTimeout(() => dismissAlert(id), 5000);
}
function dismissAlert(id) { $(id)?.remove(); if (!$("alertContainer").children.length) $("alertContainer").classList.add("hidden"); }

function switchTab(id) {
  document.querySelectorAll(".tab-content").forEach(el => el.classList.toggle("active", el.id === id));
  document.querySelectorAll(".tab-btn").forEach(el => el.classList.toggle("active", el.dataset.tab === id));
}
function updateAuthUI() {
  const signedIn = Boolean(state.user);
  $("loginButton").classList.toggle("hidden", signedIn);
  $("signupButton").classList.toggle("hidden", signedIn);
  $("userProfile").classList.toggle("hidden", !signedIn);
  if (signedIn) $("userGreeting").textContent = `Hello, ${state.user.username}`;
}
function showAuth(name) {
  $("authForms").classList.remove("hidden"); $("mainContent").classList.add("hidden");
  $("loginForm").classList.toggle("hidden", name !== "login"); $("signupForm").classList.toggle("hidden", name !== "signup");
  $("loginError").textContent = ""; $("signupError").textContent = "";
}
function showLoginForm() { showAuth("login"); }
function showSignupForm() { showAuth("signup"); }
function hideAuth() { $("authForms").classList.add("hidden"); $("mainContent").classList.remove("hidden"); }

async function checkAuth() {
  if (!sessionStorage.getItem(TOKEN_KEY)) return updateAuthUI();
  try {
    const res = await api("/api/auth-status"), data = await res.json();
    if (data.authenticated) state.user = data.user; else sessionStorage.removeItem(TOKEN_KEY);
  } catch { sessionStorage.removeItem(TOKEN_KEY); }
  updateAuthUI();
}
async function login(event) {
  event.preventDefault(); const username = $("loginUsername").value.trim(), password = $("loginPassword").value;
  $("loginError").textContent = "";
  if (!username || !password) return $("loginError").textContent = "Enter your username and password.";
  loading(true, "Signing you in…");
  try {
    const res = await api("/api/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) }), data = await res.json();
    if (!res.ok) throw new Error(data.message);
    sessionStorage.setItem(TOKEN_KEY, data.token); state.user = data.user; updateAuthUI(); hideAuth(); showAlert("Welcome back!", "success");
  } catch (err) { $("loginError").textContent = err.message || "Could not sign in. Please try again."; }
  finally { loading(false); }
}
async function signup(event) {
  event.preventDefault();
  const username = $("signupUsername").value.trim(), email = $("signupEmail").value.trim(), password = $("signupPassword").value, confirmation = $("confirmPassword").value;
  $("signupError").textContent = "";
  if (!username || !email || !password || !confirmation) return $("signupError").textContent = "Complete every field to create an account.";
  if (password !== confirmation) return $("signupError").textContent = "Your passwords do not match.";
  if (password.length < 8) return $("signupError").textContent = "Use a password with at least 8 characters.";
  loading(true, "Creating your account…");
  try {
    const res = await api("/api/register", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, email, password }) }), data = await res.json();
    if (!res.ok) throw new Error(data.message);
    $("signupFormElement").reset(); showLoginForm(); $("loginUsername").value = username; showAlert("Account created. Please sign in.", "success");
  } catch (err) { $("signupError").textContent = err.message || "Could not create your account."; }
  finally { loading(false); }
}
async function logout() {
  sessionStorage.removeItem(TOKEN_KEY); state.user = null; updateAuthUI();
  try { await api("/api/logout", { method: "POST" }); } catch { /* local logout is enough */ }
  if ($("wishlistContent").classList.contains("active")) fetchWishlist(); showAlert("You have been logged out.", "info");
}

function card(movie) {
  const poster = movie.Poster && movie.Poster !== "N/A" ? movie.Poster : "";
  return `<article class="movie-card"><div class="movie-image">${poster ? `<img src="${escapeHtml(poster)}" alt="${escapeHtml(movie.Title)} poster" onerror="this.remove();this.parentElement.classList.add('poster-unavailable')">` : ""}</div><div class="movie-info"><h3 class="movie-title">${escapeHtml(movie.Title)}</h3><p class="movie-year">${escapeHtml(movie.Year || "Saved movie")}</p><div class="card-buttons"><button class="wishlist-btn" type="button" data-wish-id="${escapeHtml(movie.imdbID)}" data-title="${escapeHtml(movie.Title)}" data-poster="${escapeHtml(poster)}"><i class="far fa-bookmark"></i> Watchlist</button><button class="review-btn" type="button" data-diary-id="${escapeHtml(movie.imdbID)}" data-title="${escapeHtml(movie.Title)}" data-poster="${escapeHtml(poster)}"><i class="fas fa-book-open"></i> Diary</button><button class="details-btn" type="button" data-favorite-id="${escapeHtml(movie.imdbID)}" data-title="${escapeHtml(movie.Title)}" data-poster="${escapeHtml(poster)}" aria-label="Toggle favorite"><i class="far fa-star"></i></button><button class="details-btn" type="button" data-details-id="${escapeHtml(movie.imdbID)}" aria-label="View details"><i class="fas fa-info-circle"></i></button></div></div></article>`;
}
async function searchMovies(query) {
  const output = $("movieResults"); output.innerHTML = ""; switchTab("movieResults"); loading(true, "Searching movies…");
  try {
    const data = await (await fetch(`${OMDB}&s=${encodeURIComponent(query)}`)).json();
    output.innerHTML = data.Response === "True" ? data.Search.map(card).join("") : `<div class="no-results"><i class="fas fa-search"></i><p>No movies found for “${escapeHtml(query)}”. Try another title.</p></div>`;
  } catch { output.innerHTML = '<div class="no-results"><i class="fas fa-exclamation-circle"></i><p>We could not search movies right now. Please try again.</p></div>'; }
  finally { loading(false); }
}
function recommendations() {
  const movies = [["tt0111161", "The Shawshank Redemption", "1994"], ["tt1375666", "Inception", "2010"], ["tt0816692", "Interstellar", "2014"], ["tt0468569", "The Dark Knight", "2008"], ["tt0133093", "The Matrix", "1999"], ["tt6751668", "Parasite", "2019"]].map(([imdbID, Title, Year]) => ({ imdbID, Title, Year }));
  $("recommendedMovies").innerHTML = movies.map(card).join("");
}
async function fetchWishlist() {
  const output = $("wishlistContent");
  if (!state.user) { output.innerHTML = '<div class="no-results"><i class="fas fa-user-lock"></i><p>Sign in to save and view movies in your wishlist.</p><button class="auth-btn" type="button" onclick="showLoginForm()">Log in</button></div>'; return; }
  output.innerHTML = '<div class="no-results"><div class="spinner"></div><p>Loading your wishlist…</p></div>';
  try {
    const res = await api("/api/wishlist"), data = await res.json(); if (!res.ok) throw new Error();
    output.innerHTML = data.wishlist?.length ? data.wishlist.map(m => card({ imdbID: m.movie_id, Title: m.movie_title, Poster: m.movie_poster })).join("") : '<div class="no-results"><i class="fas fa-heart-broken"></i><p>Your wishlist is empty. Search for a movie to add one.</p></div>';
  } catch { output.innerHTML = '<div class="no-results"><i class="fas fa-exclamation-circle"></i><p>We could not load your wishlist.</p><button class="details-btn" type="button" onclick="fetchWishlist()">Try again</button></div>'; }
}
async function toggleWishlist(movieId, movieTitle, posterUrl, button) {
  if (!state.user) { showAlert("Log in to add movies to your wishlist.", "error"); showLoginForm(); return; }
  if (button) button.disabled = true;
  try {
    const res = await api("/api/wishlist", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId, movieTitle, posterUrl: posterUrl || null }) }), data = await res.json();
    if (!res.ok) throw new Error(data.message); showAlert(data.status === "added" ? "Added to your wishlist." : "Removed from your wishlist.", data.status === "added" ? "success" : "info");
    if ($("wishlistContent").classList.contains("active")) fetchWishlist();
  } catch (err) { showAlert(err.message || "Could not update your wishlist.", "error"); }
  finally { if (button) button.disabled = false; }
}

async function toggleFavorite(movieId, movieTitle, posterUrl, button) {
  if (!state.user) { showAlert("Log in to add favorites.", "error"); showLoginForm(); return; }
  if (button) button.disabled = true;
  try {
    const res = await api("/api/favorites", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId, movieTitle, posterUrl: posterUrl || null }) }), data = await res.json();
    if (!res.ok) throw new Error(data.message);
    showAlert(data.status === "added" ? "Added to favorites." : "Removed from favorites.", data.status === "added" ? "success" : "info");
    if ($("favoritesContent").classList.contains("active")) fetchFavorites();
  } catch (err) { showAlert(err.message || "Could not update favorites.", "error"); }
  finally { if (button) button.disabled = false; }
}

async function fetchWatched() {
  const output = $("watchedContent");
  if (!state.user) { output.innerHTML = '<div class="no-results"><i class="fas fa-user-lock"></i><p>Sign in to keep a movie diary.</p><button class="auth-btn" type="button" onclick="showLoginForm()">Log in</button></div>'; return; }
  output.innerHTML = '<div class="no-results"><div class="spinner"></div><p>Loading your movie diary…</p></div>';
  try {
    const res = await api("/api/watched"), data = await res.json(); if (!res.ok) throw new Error();
    output.innerHTML = data.watched?.length ? data.watched.map(movie => `<article class="movie-card"><div class="movie-image">${movie.movie_poster ? `<img src="${escapeHtml(movie.movie_poster)}" alt="${escapeHtml(movie.movie_title)} poster">` : ""}</div><div class="movie-info"><h3 class="movie-title">${escapeHtml(movie.movie_title)}</h3><p class="movie-year">Watched ${escapeHtml(movie.watched_on)} · ${"★".repeat(movie.rating)}${"☆".repeat(5 - movie.rating)}</p>${movie.review_text ? `<p class="review-content">${escapeHtml(movie.review_text)}</p>` : ""}<div class="card-buttons"><button class="details-btn" type="button" data-details-id="${escapeHtml(movie.movie_id)}">Details</button><button class="remove-btn" type="button" data-delete-watched="${movie.id}">Remove</button></div></div></article>`).join("") : '<div class="no-results"><i class="fas fa-book-open"></i><p>Your movie diary is empty. Add a movie you have watched to start remembering it.</p></div>';
  } catch { output.innerHTML = '<div class="no-results"><i class="fas fa-exclamation-circle"></i><p>We could not load your movie diary.</p></div>'; }
}

async function fetchFavorites() {
  const output = $("favoritesContent");
  if (!state.user) { output.innerHTML = '<div class="no-results"><i class="fas fa-user-lock"></i><p>Sign in to save favorites.</p><button class="auth-btn" type="button" onclick="showLoginForm()">Log in</button></div>'; return; }
  output.innerHTML = '<div class="no-results"><div class="spinner"></div><p>Loading favorites…</p></div>';
  try {
    const res = await api("/api/favorites"), data = await res.json(); if (!res.ok) throw new Error();
    output.innerHTML = data.favorites?.length ? data.favorites.map(movie => card({ imdbID: movie.movie_id, Title: movie.movie_title, Poster: movie.movie_poster })).join("") : '<div class="no-results"><i class="far fa-star"></i><p>No favorites yet. Star the movies you love.</p></div>';
  } catch { output.innerHTML = '<div class="no-results"><i class="fas fa-exclamation-circle"></i><p>We could not load favorites.</p></div>'; }
}

async function showMovieDetails(movieId) {
  $("movieDetailContent").innerHTML = '<div class="no-results"><div class="spinner"></div><p>Loading movie details…</p></div>'; $("movieModal").classList.remove("hidden");
  try {
    const movie = await (await fetch(`${OMDB}&i=${encodeURIComponent(movieId)}&plot=full`)).json(); if (movie.Response !== "True") throw new Error();
    const poster = movie.Poster !== "N/A" ? movie.Poster : "";
    $("movieDetailContent").innerHTML = `<div class="movie-detail"><div class="movie-poster">${poster ? `<img src="${escapeHtml(poster)}" alt="${escapeHtml(movie.Title)} poster">` : ""}</div><div class="movie-details-info"><h2>${escapeHtml(movie.Title)} (${escapeHtml(movie.Year)})</h2><div class="movie-meta"><span>${escapeHtml(movie.Genre)}</span><span>${escapeHtml(movie.Runtime)}</span><span><i class="fas fa-star"></i> ${escapeHtml(movie.imdbRating)}/10</span></div><p class="movie-plot">${escapeHtml(movie.Plot)}</p><p><strong>Director:</strong> ${escapeHtml(movie.Director)}</p><p><strong>Cast:</strong> ${escapeHtml(movie.Actors)}</p><div class="movie-actions"><button class="wishlist-btn" type="button" data-wish-id="${escapeHtml(movie.imdbID)}" data-title="${escapeHtml(movie.Title)}" data-poster="${escapeHtml(poster)}"><i class="far fa-heart"></i> Wishlist</button><button class="review-btn" type="button" onclick="openReviewForm('${escapeHtml(movie.imdbID)}')"><i class="fas fa-pen"></i> Write review</button></div></div></div><section class="reviews-section"><h3>Reviews</h3><div id="movieReviews"><p>Loading reviews…</p></div></section>`;
    fetchReviews(movieId);
  } catch { $("movieDetailContent").innerHTML = '<div class="no-results"><i class="fas fa-exclamation-circle"></i><p>We could not load this movie. Please try again.</p></div>'; }
}
async function fetchReviews(movieId) {
  const output = $("movieReviews"); if (!output) return;
  try {
    const res = await api(`/api/reviews/${encodeURIComponent(movieId)}`), data = await res.json(); if (!res.ok) throw new Error();
    if (!data.reviews?.length) { output.innerHTML = "<p>No reviews yet. Be the first to review!</p>"; return; }
    output.innerHTML = data.reviews.map(review => {
      const mine = state.user?.id === review.user_id, encoded = encodeURIComponent(review.review_text || "");
      const actions = mine ? `<div class="review-actions"><button class="edit-review-btn" type="button" onclick="editReview(${review.id}, '${encoded}', '${movieId}')">Edit</button><button class="delete-review-btn" type="button" onclick="deleteReview(${review.id}, '${movieId}')">Delete</button></div>` : "";
      return `<article class="review-item"><div class="review-header"><span class="reviewer-name">${escapeHtml(review.username)}</span><span class="review-date">${new Date(review.created_at).toLocaleDateString()}</span></div><div class="review-rating">${"★".repeat(review.rating)}${"☆".repeat(5 - review.rating)}</div><div class="review-content">${escapeHtml(review.review_text || "No written comment.")}</div>${actions}</article>`;
    }).join("");
  } catch { output.innerHTML = "<p>We could not load reviews. Please try again.</p>"; }
}
function openReviewForm(movieId) {
  if (!state.user) { showAlert("Log in to write a review.", "error"); showLoginForm(); return; }
  $("reviewMovieId").value = movieId; $("ratingValue").value = "0"; $("reviewText").value = ""; $("ratingDescription").textContent = "Choose a rating";
  document.querySelectorAll("#reviewForm .stars button").forEach(el => el.classList.remove("active")); $("reviewModal").classList.remove("hidden");
}
function openDiaryForm(movieId, movieTitle, posterUrl) {
  if (!state.user) { showAlert("Log in to add a movie to your diary.", "error"); showLoginForm(); return; }
  $("diaryMovieId").value = movieId; $("diaryMovieTitle").value = movieTitle; $("diaryMoviePoster").value = posterUrl || "";
  $("watchedOn").value = new Date().toISOString().slice(0, 10); $("diaryRating").value = "0"; $("diaryReviewText").value = ""; $("diaryRatingDescription").textContent = "Choose a rating";
  document.querySelectorAll("#diaryStars button").forEach(el => el.classList.remove("active")); $("diaryModal").classList.remove("hidden");
}
function closeDiaryModal() { $("diaryModal").classList.add("hidden"); }
async function saveDiaryEntry(event) {
  event.preventDefault();
  const rating = Number($("diaryRating").value);
  if (!rating) return showAlert("Choose a rating from 1 to 5.", "error");
  try {
    const res = await api("/api/watched", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId: $("diaryMovieId").value, movieTitle: $("diaryMovieTitle").value, posterUrl: $("diaryMoviePoster").value, watchedOn: $("watchedOn").value, rating, reviewText: $("diaryReviewText").value }) }), data = await res.json();
    if (!res.ok) throw new Error(data.message); closeDiaryModal(); showAlert("Saved to your movie diary.", "success"); if ($("watchedContent").classList.contains("active")) fetchWatched();
  } catch (err) { showAlert(err.message || "Could not save this diary entry.", "error"); }
}
async function deleteWatched(id) {
  try {
    const res = await api(`/api/watched/${id}`, { method: "DELETE" }), data = await res.json(); if (!res.ok) throw new Error(data.message);
    showAlert("Diary entry removed.", "info"); fetchWatched();
  } catch (err) { showAlert(err.message || "Could not remove this entry.", "error"); }
}
function closeNewReviewModal() { $("reviewModal").classList.add("hidden"); }
function closeReviewDialogs() { $("editReviewModal").classList.add("hidden"); $("deleteReviewModal").classList.add("hidden"); }
async function submitReview(event) {
  event.preventDefault(); const movieId = $("reviewMovieId").value, rating = Number($("ratingValue").value), reviewText = $("reviewText").value;
  if (!rating) return showAlert("Choose a rating from 1 to 5.", "error"); loading(true, "Publishing your review…");
  try { const res = await api("/api/reviews", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ movieId, rating, reviewText }) }), data = await res.json(); if (!res.ok) throw new Error(data.message); closeNewReviewModal(); showAlert("Your review has been published.", "success"); fetchReviews(movieId); }
  catch (err) { showAlert(err.message || "Could not publish your review.", "error"); } finally { loading(false); }
}
function editReview(id, text, movieId) { $("editReviewModal").dataset.reviewId = id; $("editReviewModal").dataset.movieId = movieId; $("editReviewText").value = decodeURIComponent(text); $("editReviewModal").classList.remove("hidden"); }
async function saveEditedReview() {
  const modal = $("editReviewModal"), reviewText = $("editReviewText").value.trim(); if (!reviewText) return showAlert("A review comment is required when editing.", "error");
  try { const res = await api(`/api/reviews/${modal.dataset.reviewId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ reviewText }) }), data = await res.json(); if (!res.ok) throw new Error(data.message); closeReviewDialogs(); showAlert("Review updated.", "success"); fetchReviews(modal.dataset.movieId); } catch (err) { showAlert(err.message || "Could not update your review.", "error"); }
}
function deleteReview(id, movieId) { $("deleteReviewModal").dataset.reviewId = id; $("deleteReviewModal").dataset.movieId = movieId; $("deleteReviewModal").classList.remove("hidden"); }
async function confirmDeleteReview() {
  const modal = $("deleteReviewModal");
  try { const res = await api(`/api/reviews/${modal.dataset.reviewId}`, { method: "DELETE" }), data = await res.json(); if (!res.ok) throw new Error(data.message); closeReviewDialogs(); showAlert("Review deleted.", "success"); fetchReviews(modal.dataset.movieId); } catch (err) { showAlert(err.message || "Could not delete your review.", "error"); }
}
function showHomePage() { hideAuth(); switchTab("homeContent"); }
function showWishlist() { hideAuth(); switchTab("wishlistContent"); fetchWishlist(); }
function showWatched() { hideAuth(); switchTab("watchedContent"); fetchWatched(); }
function showFavorites() { hideAuth(); switchTab("favoritesContent"); fetchFavorites(); }

document.addEventListener("DOMContentLoaded", () => {
  $("searchButton").addEventListener("click", () => { const query = $("searchBox").value.trim(); query ? searchMovies(query) : showAlert("Enter a movie title to search.", "error"); });
  $("searchBox").addEventListener("keydown", e => { if (e.key === "Enter") $("searchButton").click(); });
  $("loginButton").addEventListener("click", showLoginForm); $("signupButton").addEventListener("click", showSignupForm); $("logoutButton").addEventListener("click", logout); $("switchToSignup").addEventListener("click", showSignupForm); $("switchToLogin").addEventListener("click", showLoginForm);
  $("loginFormElement").addEventListener("submit", login); $("signupFormElement").addEventListener("submit", signup); $("homeButton").addEventListener("click", showHomePage); $("wishlistButton").addEventListener("click", showWishlist); $("reviewForm").addEventListener("submit", submitReview);
  document.querySelectorAll(".tab-btn").forEach(el => el.addEventListener("click", () => ({ wishlistContent: showWishlist, watchedContent: showWatched, favoritesContent: showFavorites }[el.dataset.tab] || (() => switchTab(el.dataset.tab)))()));
  document.querySelectorAll("#reviewForm .stars button").forEach(el => el.addEventListener("click", () => { const rating = Number(el.dataset.rating); $("ratingValue").value = rating; $("ratingDescription").textContent = `${rating} out of 5`; document.querySelectorAll("#reviewForm .stars button").forEach(star => star.classList.toggle("active", Number(star.dataset.rating) <= rating)); }));
  $("diaryForm").addEventListener("submit", saveDiaryEntry);
  document.querySelectorAll("#diaryStars button").forEach(el => el.addEventListener("click", () => { const rating = Number(el.dataset.rating); $("diaryRating").value = rating; $("diaryRatingDescription").textContent = `${rating} out of 5`; document.querySelectorAll("#diaryStars button").forEach(star => star.classList.toggle("active", Number(star.dataset.rating) <= rating)); }));
  document.addEventListener("click", e => { const wish = e.target.closest("[data-wish-id]"), favorite = e.target.closest("[data-favorite-id]"), diary = e.target.closest("[data-diary-id]"), details = e.target.closest("[data-details-id]"), removeWatched = e.target.closest("[data-delete-watched]"); if (wish) toggleWishlist(wish.dataset.wishId, wish.dataset.title, wish.dataset.poster, wish); if (favorite) toggleFavorite(favorite.dataset.favoriteId, favorite.dataset.title, favorite.dataset.poster, favorite); if (diary) openDiaryForm(diary.dataset.diaryId, diary.dataset.title, diary.dataset.poster); if (details) showMovieDetails(details.dataset.detailsId); if (removeWatched) deleteWatched(removeWatched.dataset.deleteWatched); });
  document.querySelectorAll(".close-modal").forEach(el => el.addEventListener("click", () => el.closest(".modal").classList.add("hidden"))); window.addEventListener("click", e => { if (e.target.classList.contains("modal")) e.target.classList.add("hidden"); });
  $("darkModeToggle").addEventListener("click", () => { document.body.classList.toggle("dark-mode"); localStorage.setItem("darkMode", document.body.classList.contains("dark-mode")); }); document.body.classList.toggle("dark-mode", localStorage.getItem("darkMode") === "true");
  recommendations(); checkAuth();
});
