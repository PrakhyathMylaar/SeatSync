import { useCallback, useEffect, useMemo, useState } from "react";
import {
  getCurrentUser, getEvent, getEvents, getMyBookings, holdSeat, loginUser, payDummy,
  registerUser, releaseSeat
} from "./api.js";
import { socket } from "./socket.js";

function formatShowDate(value) {
  return new Date(value).toLocaleDateString([], {
    weekday: "short", day: "numeric", month: "short", year: "numeric"
  });
}

function formatTime(value) {
  return new Date(value).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
}

function formatDuration(minutes = 0) {
  const hours = Math.floor(minutes / 60);
  const mins = minutes % 60;
  return `${hours}h ${mins}m`;
}

function Brand() {
  return <div className="brand"><span className="brand-mark">S</span><span>SeatSync</span></div>;
}

function AuthPage({ onAuthenticated }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const submit = async (event) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      const cleanUsername = username.trim().toLowerCase();
      const result = mode === "register"
        ? await registerUser({
            username: cleanUsername,
            fullName: fullName.trim(),
            email: email.trim().toLowerCase(),
            password
          })
        : await loginUser({ username: cleanUsername, password });

      if (!result?.token || !result?.user) {
        throw new Error("The server response was incomplete. Check that the backend is running the current SeatSync version.");
      }
      localStorage.setItem("seatsync-token", result.token);
      localStorage.setItem("seatsync-user", JSON.stringify(result.user));
      onAuthenticated(result.user);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth-shell">
      <header className="topbar"><Brand /><span className="auth-top-note">MOVIES · SHOWS · LIVE SEATS</span></header>
      <main className="auth-layout">
        <section className="auth-intro">
          <p className="eyebrow">YOUR MOVIE NIGHT STARTS HERE</p>
          <h1>Pick a movie.<br /><span>Own the moment.</span></h1>
          <p className="hero-copy">Book cinema tickets across DRC, INOX and PVR. Choose your show, sit together and get instant seat updates.</p>
          <div className="auth-feature-row"><span>01 / LIVE SEAT MAP</span><span>02 / GROUP SEATING</span><span>03 / DEMO PAYMENT</span></div>
        </section>
        <section className="auth-card">
          <div className="auth-tabs">
            <button type="button" className={mode === "login" ? "active" : ""} onClick={() => { setMode("login"); setError(""); }}>Login</button>
            <button type="button" className={mode === "register" ? "active" : ""} onClick={() => { setMode("register"); setError(""); }}>Create account</button>
          </div>
          <p className="eyebrow">{mode === "login" ? "WELCOME BACK" : "NEW TO SEATSYNC?"}</p>
          <h2>{mode === "login" ? "Sign in to continue" : "Create your account"}</h2>
          <p className="auth-subtitle">{mode === "login" ? "Enter your username and password." : "A few details are all we need to get started."}</p>
          {error && <div className="error-banner auth-error" role="alert">{error}</div>}
          <form className="auth-form" onSubmit={submit}>
            {mode === "register" && <>
              <label>Full name<input value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Your full name" minLength={2} maxLength={80} autoComplete="name" required /></label>
              <label>Email address<input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" required /></label>
            </>}
            <label>Username<input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="e.g. ananya_rao" minLength={3} maxLength={24} autoComplete="username" required /></label>
            <label>Password<input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder={mode === "register" ? "At least 8 characters" : "Your password"} minLength={mode === "register" ? 8 : 1} autoComplete={mode === "register" ? "new-password" : "current-password"} required /></label>
            <button className="primary-button auth-submit" type="submit" disabled={busy}>{busy ? "Please wait…" : mode === "login" ? "Login to SeatSync →" : "Create account →"}</button>
          </form>
          <p className="auth-switch">{mode === "login" ? "New here?" : "Already registered?"} <button type="button" onClick={() => { setMode(mode === "login" ? "register" : "login"); setError(""); }}>{mode === "login" ? "Register now" : "Login instead"}</button></p>
          <p className="auth-security">Passwords are stored as secure hashes, not plain text.</p>
        </section>
      </main>
    </div>
  );
}

function PaymentPage({ event, seats, user, busy, error, onCancel, onPay }) {
  const [accountNumber, setAccountNumber] = useState("");
  const [accountPassword, setAccountPassword] = useState("");
  const total = seats.reduce((sum, seat) => sum + seat.price, 0);
  const [amount, setAmount] = useState(String(total));

  const submit = (eventObject) => {
    eventObject.preventDefault();
    onPay({
      seatIds: seats.map((seat) => seat.id),
      accountNumber,
      accountPassword,
      amount: Number(amount)
    });
  };

  return (
    <div className="app-shell">
      <header className="topbar"><Brand /><span className="payment-top-note">SIMULATED PAYMENT GATEWAY</span></header>
      <main className="payment-page-wrap">
        <button className="back-link" type="button" onClick={onCancel}>← Back to seat selection</button>
        <div className="payment-layout">
          <section className="payment-info">
            <p className="eyebrow">ONE LAST STEP</p>
            <h1>Make it a<br /><span>movie night.</span></h1>
            <p className="hero-copy">This is a simulated payment page for your classroom project. It does not connect to a real bank or move money.</p>
            <div className="demo-warning"><strong>DEMO ONLY</strong><p>Use made-up details only. Never enter a real bank account number or banking password.</p></div>
          </section>
          <section className="payment-card">
            <div className="payment-card-head"><div><p className="eyebrow">BOOKING SUMMARY</p><h2>{event.movieId?.title || "Movie"}</h2></div><span className="demo-chip">MOCK GATEWAY</span></div>
            <div className="order-line"><span>Theatre</span><strong>{event.theatreId?.name} · {event.screenName}</strong></div>
            <div className="order-line"><span>Show</span><strong>{formatShowDate(event.startsAt)} · {formatTime(event.startsAt)}</strong></div>
            <div className="order-line"><span>Tickets</span><strong>{seats.length} {seats.length === 1 ? "person" : "people"}</strong></div>
            <div className="order-line"><span>Seats</span><strong>{seats.map((seat) => seat.seatNumber).join(", ")}</strong></div>
            {seats.map((seat) => <div className="order-line seat-price-line" key={seat.id}><span>{seat.seatNumber} · {seat.category}</span><strong>₹{seat.price}</strong></div>)}
            <div className="order-line"><span>Booking as</span><strong>{user.fullName}</strong></div>
            <div className="order-total"><span>Total amount</span><strong>₹{total}</strong></div>
            {error && <div className="error-banner" role="alert">{error}</div>}
            <form className="payment-form" onSubmit={submit}>
              <p className="eyebrow">DUMMY BANK DETAILS</p>
              <label>Dummy account number<input inputMode="numeric" value={accountNumber} onChange={(e) => setAccountNumber(e.target.value.replace(/\D/g, "").slice(0, 18))} placeholder="123456789012" minLength={8} maxLength={18} required /></label>
              <label>Dummy account password<input type="password" value={accountPassword} onChange={(e) => setAccountPassword(e.target.value)} placeholder="Enter any demo password" minLength={4} maxLength={64} required /></label>
              <label>Payment amount (₹)<input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} min="1" step="0.01" required /></label>
              <p className="payment-footnote">The server calculates and validates the total from your selected seats. The dummy password is never stored.</p>
              <button className="primary-button pay-button" type="submit" disabled={busy}>{busy ? "Processing demo payment…" : `Pay ₹${total} and confirm tickets`}</button>
              <button className="text-button payment-cancel" type="button" onClick={onCancel} disabled={busy}>Cancel payment</button>
            </form>
          </section>
        </div>
      </main>
    </div>
  );
}

function MoviePoster({ movie, index = 0 }) {
  const theme = movie.posterTheme || ["orion", "echo", "chase"][index % 3];
  return <div className={`movie-poster poster-${theme}`}>
    <span className="poster-kicker">SEATSYNC PREMIERE</span>
    <span className="poster-orbit" />
    <strong>{movie.title}</strong>
    <small>{movie.genre}</small>
    <span className="poster-bottom">{movie.certificate || "U/A"} · {formatDuration(movie.durationMinutes)}</span>
  </div>;
}

function App() {
  const [user, setUser] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [events, setEvents] = useState([]);
  const [selectedMovieId, setSelectedMovieId] = useState("");
  const [selectedTheatreKey, setSelectedTheatreKey] = useState("");
  const [selectedEventId, setSelectedEventId] = useState("");
  const [partySize, setPartySize] = useState(2);
  const [seatSelectionStarted, setSeatSelectionStarted] = useState(false);
  const [eventData, setEventData] = useState(null);
  const [selectedSeatIds, setSelectedSeatIds] = useState([]);
  const [paymentOpen, setPaymentOpen] = useState(false);
  const [booking, setBooking] = useState(null);
  const [myBookings, setMyBookings] = useState([]);
  const [showBookings, setShowBookings] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);

  // Validate any saved login token with the backend. This prevents an old or
  // expired browser session from leaving the UI stuck in a logged-in state.
  useEffect(() => {
    const token = localStorage.getItem("seatsync-token");
    if (!token) {
      localStorage.removeItem("seatsync-user");
      setAuthChecking(false);
      return;
    }

    getCurrentUser()
      .then((result) => {
        setUser(result.user);
        localStorage.setItem("seatsync-user", JSON.stringify(result.user));
      })
      .catch(() => {
        localStorage.removeItem("seatsync-token");
        localStorage.removeItem("seatsync-user");
        setUser(null);
      })
      .finally(() => setAuthChecking(false));
  }, []);

  const refreshEvents = useCallback(async () => {
    const data = await getEvents();
    setEvents(data.events || []);
  }, []);

  const refreshEvent = useCallback(async () => {
    if (!selectedEventId) return;
    const data = await getEvent(selectedEventId);
    setEventData(data);
    setSelectedSeatIds((current) => current.filter((id) => data.seats.some((seat) => seat.id === id && seat.isMine)));
  }, [selectedEventId]);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;
    setLoading(true);
    setError("");
    refreshEvents()
      .catch((loadError) => { if (active) setError(loadError.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [user, refreshEvents]);

  useEffect(() => {
    if (!user || !selectedEventId) return undefined;
    setEventData(null);
    refreshEvent().catch((loadError) => setError(loadError.message));
    socket.emit("join-event", selectedEventId);
    const handleSeatUpdated = (payload) => {
      setNotice(payload.message);
      refreshEvent().catch((loadError) => setError(loadError.message));
    };
    socket.on("seat:updated", handleSeatUpdated);
    return () => {
      socket.off("seat:updated", handleSeatUpdated);
      socket.emit("leave-event", selectedEventId);
    };
  }, [user, selectedEventId, refreshEvent]);

  const movies = useMemo(() => {
    const unique = new Map();
    events.forEach((screening) => {
      const movie = screening.movieId;
      if (movie?._id) unique.set(String(movie._id), movie);
    });
    return [...unique.values()];
  }, [events]);

  const movieShows = useMemo(
    () => events.filter((screening) => String(screening.movieId?._id) === selectedMovieId),
    [events, selectedMovieId]
  );

  const theatres = useMemo(() => {
    const unique = new Map();
    movieShows.forEach((show) => {
      if (!unique.has(show.theatreId?.key)) {
        unique.set(show.theatreId?.key, {
          key: show.theatreId?.key,
          name: show.theatreId?.name,
          location: show.theatreId?.location
        });
      }
    });
    return [...unique.values()];
  }, [movieShows]);

  const theatreShows = useMemo(
    () => movieShows.filter((show) => show.theatreId?.key === selectedTheatreKey).sort((a, b) => new Date(a.startsAt) - new Date(b.startsAt)),
    [movieShows, selectedTheatreKey]
  );

  const currentEvent = eventData?.event;
  const selectedMovie = currentEvent?.movieId || movies.find((movie) => String(movie._id) === selectedMovieId);
  const selectedSeats = useMemo(
    () => (eventData?.seats || []).filter((seat) => selectedSeatIds.includes(seat.id) && seat.isMine),
    [eventData, selectedSeatIds]
  );
  const seatsByRow = useMemo(() => {
    if (!eventData) return [];
    const rows = [...new Set(eventData.seats.map((seat) => seat.row))];
    return rows.map((row) => ({ row, seats: eventData.seats.filter((seat) => seat.row === row) }));
  }, [eventData]);

  const clearCurrentSelection = async () => {
    const ids = [...selectedSeatIds];
    await Promise.all(ids.map((id) => releaseSeat(id).catch(() => {})));
    setSelectedSeatIds([]);
  };

  const chooseMovie = async (movieId) => {
    if (selectedSeatIds.length) await clearCurrentSelection();
    setSelectedMovieId(movieId);
    setSelectedTheatreKey("");
    setSelectedEventId("");
    setEventData(null);
    setSeatSelectionStarted(false);
    setBooking(null);
    setPaymentOpen(false);
    setError("");
  };

  const chooseTheatre = async (theatreKey) => {
    if (selectedSeatIds.length) await clearCurrentSelection();
    setSelectedTheatreKey(theatreKey);
    setSelectedEventId("");
    setEventData(null);
    setSeatSelectionStarted(false);
    setBooking(null);
    setError("");
  };

  const chooseShow = async (show) => {
    if (selectedSeatIds.length) await clearCurrentSelection();
    setSelectedEventId(show._id);
    setPartySize(2);
    setSeatSelectionStarted(false);
    setEventData(null);
    setBooking(null);
    setPaymentOpen(false);
    setError("");
  };

  const handleSeatToggle = async (seat) => {
    if (busy || !seatSelectionStarted) return;
    setError("");
    const isSelected = selectedSeatIds.includes(seat.id);
    if (!isSelected && selectedSeatIds.length >= partySize) {
      setError(`You selected ${partySize} ticket${partySize === 1 ? "" : "s"}. Remove a seat before choosing another.`);
      return;
    }

    setBusy(true);
    try {
      if (isSelected) {
        await releaseSeat(seat.id);
        setSelectedSeatIds((current) => current.filter((id) => id !== seat.id));
        setNotice(`Seat ${seat.seatNumber} released.`);
      } else {
        await holdSeat(seat.id);
        setSelectedSeatIds((current) => [...current, seat.id]);
        setNotice(`Seat ${seat.seatNumber} held temporarily for your booking.`);
      }
      await refreshEvent();
    } catch (actionError) {
      setError(actionError.message);
      await refreshEvent().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const handlePayment = async (paymentDetails) => {
    setBusy(true);
    setError("");
    try {
      const result = await payDummy(paymentDetails);
      setBooking(result.booking);
      setPaymentOpen(false);
      setSelectedSeatIds([]);
      setSeatSelectionStarted(false);
      setNotice("Dummy payment successful. Your movie tickets are confirmed.");
      await refreshEvent();
      await refreshEvents();
    } catch (actionError) {
      setError(actionError.message);
      await refreshEvent().catch(() => {});
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    await clearCurrentSelection();
    localStorage.removeItem("seatsync-token");
    localStorage.removeItem("seatsync-user");
    setUser(null);
    setEvents([]);
    setSelectedMovieId("");
    setSelectedTheatreKey("");
    setSelectedEventId("");
    setEventData(null);
    setPaymentOpen(false);
    setBooking(null);
    setShowBookings(false);
    setError("");
    setNotice("");
    setLoading(true);
  };

  const loadMyBookings = async () => {
    setError("");
    try {
      const data = await getMyBookings();
      setMyBookings(data.bookings || []);
      setShowBookings((value) => !value);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const backToShows = async () => {
    await clearCurrentSelection();
    setSelectedEventId("");
    setEventData(null);
    setSeatSelectionStarted(false);
    setPaymentOpen(false);
    setError("");
  };

  if (authChecking) {
    return (
      <div className="auth-shell">
        <header className="topbar"><Brand /></header>
        <main className="auth-layout"><section className="auth-card"><h2>Checking your session…</h2><p className="auth-subtitle">Connecting to SeatSync.</p></section></main>
      </div>
    );
  }
  if (!user) return <AuthPage onAuthenticated={setUser} />;
  if (paymentOpen && currentEvent && selectedSeats.length === partySize) {
    return <PaymentPage event={currentEvent} seats={selectedSeats} user={user} busy={busy} error={error} onCancel={() => { setPaymentOpen(false); setError(""); }} onPay={handlePayment} />;
  }

  return (
    <div className="app-shell">
      <header className="topbar">
        <Brand />
        <div className="topbar-right">
          <div className="live-indicator"><span className="pulse-dot" /> LIVE SEAT AVAILABILITY</div>
          <span className="user-pill">{user.fullName}</span>
          <button className="header-button" onClick={loadMyBookings}>My tickets</button>
          <button className="header-button logout-button" onClick={handleLogout}>Logout</button>
        </div>
      </header>

      <main className="page-wrap cinema-page">
        <section className="hero cinema-hero">
          <div>
            <p className="eyebrow">THREE MOVIES · THREE THEATRES · LIVE SEATS</p>
            <h1>Big screen.<br /><span>Your seats.</span></h1>
            <p className="hero-copy">Welcome, {user.fullName}. Choose a movie, find a show at DRC, INOX or PVR, pick your group seats and confirm your tickets.</p>
          </div>
          <div className="hero-stat"><strong>36</strong><span>shows available</span><div className="hero-stat-line" /></div>
        </section>

        {notice && <div className="notice" role="status"><span className="notice-dot" />{notice}<button onClick={() => setNotice("")} aria-label="Dismiss notification">×</button></div>}
        {error && <div className="error-banner" role="alert">{error}<button onClick={() => setError("")} aria-label="Dismiss error">×</button></div>}

        {showBookings && <section className="my-bookings-panel">
          <div className="section-heading"><div><p className="eyebrow">YOUR ACCOUNT</p><h2>My tickets</h2></div><button className="text-button" onClick={() => setShowBookings(false)}>Close ×</button></div>
          {myBookings.length === 0 ? <p className="muted">You have no confirmed tickets yet.</p> : myBookings.map((item) => (
            <div className="my-booking-row" key={item._id}>
              <div>
                <strong>{item.eventId?.movieId?.title || "Movie"}</strong>
                <span>{item.eventId?.theatreId?.name} · {item.eventId?.showTime} · Seats {item.seatNumbers?.join(", ")}</span>
                <small>{item.bookingReference}</small>
              </div>
              <strong>₹{item.amount}</strong>
            </div>
          ))}
        </section>}

        <section className="movie-section">
          <div className="section-heading movie-section-heading"><div><p className="eyebrow">STEP 01</p><h2>Choose your movie</h2></div><span className="count-pill">{movies.length} movies</span></div>
          {loading ? <p className="muted">Loading movies and showtimes…</p> : (
            <>
            <div className="movie-grid">
              {movies.map((movie, index) => (
                <button type="button" key={movie._id} className={`movie-card ${selectedMovieId === String(movie._id) ? "active" : ""}`} onClick={() => chooseMovie(String(movie._id))}>
                  <MoviePoster movie={movie} index={index} />
                  <div className="movie-card-info"><strong>{movie.title}</strong><span>{movie.genre}</span><small>{movie.language} · {formatDuration(movie.durationMinutes)} · {movie.certificate}</small></div>
                  <span className="movie-card-arrow">{selectedMovieId === String(movie._id) ? "✓" : "＋"}</span>
                </button>
              ))}
              {!loading && movies.length === 0 && <p className="muted">No movie screenings found. Check the backend terminal, then run `npm run seed` from the backend folder.</p>}
            </div>
            {movies.length === 0 && <button className="text-button" type="button" onClick={() => { setLoading(true); setError(""); refreshEvents().catch((loadError) => setError(loadError.message)).finally(() => setLoading(false)); }}>Retry loading movies</button>}
            </>
          )}
        </section>

        {selectedMovie && !currentEvent && <section className="theatre-section">
          <div className="section-heading"><div><p className="eyebrow">STEP 02</p><h2>Choose a theatre</h2></div><span className="count-pill">3 cinema partners</span></div>
          <div className="theatre-grid">
            {theatres.map((theatre) => (
              <button type="button" key={theatre.key} className={`theatre-card ${selectedTheatreKey === theatre.key ? "active" : ""}`} onClick={() => chooseTheatre(theatre.key)}>
                <span className={`theatre-logo theatre-${theatre.key}`}>{theatre.name}</span>
                <span className="theatre-card-copy"><strong>{theatre.name}</strong><small>{theatre.location}</small></span>
                <span className="theatre-select-mark">{selectedTheatreKey === theatre.key ? "✓" : "→"}</span>
              </button>
            ))}
          </div>
        </section>}

        {selectedMovie && selectedTheatreKey && !currentEvent && <section className="showtime-section">
          <div className="section-heading"><div><p className="eyebrow">STEP 03</p><h2>Select a showtime</h2><p className="section-subtitle">{theatres.find((theatre) => theatre.key === selectedTheatreKey)?.name} · {theatreShows.length ? formatShowDate(theatreShows[0].startsAt) : "No shows"}</p></div><span className="count-pill">{theatreShows.length} shows</span></div>
          <div className="showtime-grid">
            {theatreShows.map((show) => (
              <button type="button" key={show._id} className="showtime-card" onClick={() => chooseShow(show)}>
                <strong>{formatTime(show.startsAt)}</strong>
                <span>{show.screenName}</span>
                <small>Available · Select</small>
              </button>
            ))}
          </div>
        </section>}

        {selectedEventId && <section className="booking-panel cinema-booking-panel">
          {!eventData ? <div className="empty-panel"><div className="empty-icon">◷</div><h2>Loading show seats</h2><p>Getting the live seating layout for this screening.</p></div> : <>
            <div className="event-detail-head"><div>
              <p className="eyebrow">{seatSelectionStarted ? "STEP 05 · SELECT YOUR SEATS" : "STEP 04 · TICKETS"}</p>
              <h2>{currentEvent.movieId?.title}</h2>
              <p className="event-meta">{currentEvent.theatreId?.name} · {currentEvent.screenName} <span>·</span> {formatShowDate(currentEvent.startsAt)} <span>·</span> {formatTime(currentEvent.startsAt)}</p>
            </div><div className="availability-chip"><span className="pulse-dot" /> Live</div></div>
            <p className="event-description">{currentEvent.movieId?.genre} · {currentEvent.movieId?.language} · {formatDuration(currentEvent.movieId?.durationMinutes)} · {currentEvent.movieId?.certificate}</p>

            {!seatSelectionStarted && <div className="party-size-card">
              <div><p className="eyebrow">HOW MANY PEOPLE ARE GOING?</p><h3>Select number of tickets</h3><p>Choose between 1 and 8 seats for this show.</p></div>
              <div className="party-counter"><button type="button" aria-label="Remove one ticket" disabled={partySize <= 1} onClick={() => setPartySize((count) => Math.max(1, count - 1))}>−</button><strong>{partySize}</strong><button type="button" aria-label="Add one ticket" disabled={partySize >= 8} onClick={() => setPartySize((count) => Math.min(8, count + 1))}>＋</button></div>
              <button className="primary-button" type="button" onClick={() => setSeatSelectionStarted(true)}>Choose {partySize} seat{partySize === 1 ? "" : "s"} →</button>
            </div>}

            {seatSelectionStarted && <>
              <div className="seat-summary"><div><strong>{eventData.summary.available}</strong><span>Available</span></div><div><strong>{eventData.summary.held}</strong><span>On hold</span></div><div><strong>{eventData.summary.booked}</strong><span>Booked</span></div></div>
              <div className="seat-map-card cinema-seat-map">
                <div className="screen-wrap"><div className="screen-shape" /><span>SCREEN THIS WAY</span></div>
                <div className="seat-legend">
                  <span><i className="legend-box available-box" /> Available</span>
                  <span><i className="legend-box held-box" /> On hold</span>
                  <span><i className="legend-box booked-box" /> Booked</span>
                  <span><i className="legend-box mine-box" /> Your selection</span>
                </div>
                <div className="seat-rows">{seatsByRow.map(({ row, seats }) => (
                  <div className="seat-row" key={row}>
                    <span className="row-label">{row}</span>
                    <div className="seat-list cinema-seat-list">{seats.map((seat) => {
                      const isMine = selectedSeatIds.includes(seat.id) && seat.isMine;
                      const seatClass = isMine ? "mine" : seat.status;
                      const disabled = busy || seat.status === "booked" || (seat.status === "held" && !seat.isMine) || (!isMine && selectedSeatIds.length >= partySize);
                      return <span className="seat-slot" key={seat.id}>
                        <button type="button" className={`seat ${seatClass} ${seat.category.toLowerCase()} ${isMine ? "selected" : ""}`} disabled={disabled} onClick={() => handleSeatToggle(seat)} title={`${seat.seatNumber} · ${seat.category} · ₹${seat.price} · ${seat.isMine ? "Your hold" : seat.status}`}>
                          {seat.number}
                        </button>
                      </span>;
                    }).reduce((nodes, node, index) => {
                      nodes.push(node);
                      if (index === 4) nodes.push(<span className="seat-aisle" key={`aisle-${row}`} />);
                      return nodes;
                    }, [])}</div>
                    <span className="row-label">{row}</span>
                  </div>
                ))}</div>
                <div className="seat-price-guide"><span>Silver · ₹180</span><span>Gold · ₹250</span><span>Platinum · ₹320</span></div>
                <p className="map-hint">Choose exactly {partySize} seat{partySize === 1 ? "" : "s"}. Held seats are temporarily blocked for other users.</p>
              </div>
              <div className="selection-checkout-bar">
                <div><span>Selected {selectedSeatIds.length} of {partySize}</span><strong>{selectedSeatIds.length ? selectedSeats.map((seat) => seat.seatNumber).join(", ") : "Choose your seats"}</strong></div>
                <div><small>Seat total</small><strong>₹{selectedSeats.reduce((sum, seat) => sum + seat.price, 0)}</strong></div>
                <button className="primary-button" type="button" disabled={busy || selectedSeats.length !== partySize} onClick={() => { setError(""); setPaymentOpen(true); }}>Proceed to payment →</button>
              </div>
            </>}

            <div className="booking-navigation"><button className="text-button" type="button" onClick={backToShows}>← Change showtime</button>{seatSelectionStarted && <button className="text-button" type="button" onClick={async () => { await clearCurrentSelection(); setSeatSelectionStarted(false); }}>Change ticket quantity</button>}</div>

            {booking && <div className="success-card"><div className="success-icon">✓</div><div><p className="eyebrow">TICKETS CONFIRMED</p><h3>{booking.bookingReference}</h3><p>{booking.movieTitle} · {booking.theatreName} · {booking.showTime}</p><p>Seats: {booking.seatNumbers?.join(", ")} · Total ₹{booking.amount}</p><small>Payment: {booking.paymentReference} · Account {booking.maskedAccountNumber}</small></div></div>}
          </>}
        </section>}

        <footer className="footer"><span>SeatSync · Cinema ticket booking mini project</span><span>React + Express + MongoDB + Socket.IO + JWT</span></footer>
      </main>
    </div>
  );
}

export default App;
