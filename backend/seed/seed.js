import { loadEnvironment, validateEnvironment, getMongoHost, envFilePath } from "../config/environment.js";
loadEnvironment();

import mongoose from "mongoose";
import Movie from "../models/Movie.js";
import Theatre from "../models/Theatre.js";
import Event from "../models/Event.js";
import Seat from "../models/Seat.js";
import Booking from "../models/Booking.js";

const sampleMovies = [
  {
    title: "Project Orion",
    synopsis: "A deep-space rescue mission uncovers a signal that could change humanity's future.",
    genre: "Sci-Fi / Adventure",
    language: "English",
    certificate: "U/A",
    durationMinutes: 148,
    posterTheme: "orion"
  },
  {
    title: "Echoes of Tomorrow",
    synopsis: "A music teacher returns to her hometown and discovers a family mystery hidden in old recordings.",
    genre: "Drama / Mystery",
    language: "Kannada",
    certificate: "U",
    durationMinutes: 132,
    posterTheme: "echo"
  },
  {
    title: "Chase Protocol",
    synopsis: "A suspended detective has one night to stop a city-wide cyber attack.",
    genre: "Action / Thriller",
    language: "Hindi",
    certificate: "U/A",
    durationMinutes: 126,
    posterTheme: "chase"
  }
];

const sampleTheatres = [
  { key: "drc", name: "DRC", location: "DRC Demo Branch", screenCount: 1 },
  { key: "inox", name: "INOX", location: "INOX Demo Branch", screenCount: 1 },
  { key: "pvr", name: "PVR", location: "PVR Demo Branch", screenCount: 1 }
];
const showTimes = ["09:15", "12:45", "16:30", "20:15"];
const rows = ["A", "B", "C", "D", "E", "F"];
const seatsPerRow = 10;
const holdPrices = {
  Silver: 180,
  Gold: 250,
  Platinum: 320
};

function makeShowDateAndTime(time) {
  const [hour, minute] = time.split(":").map(Number);
  const showDate = new Date();
  showDate.setDate(showDate.getDate() + 1);
  showDate.setHours(0, 0, 0, 0);
  const startsAt = new Date(showDate);
  startsAt.setHours(hour, minute, 0, 0);
  return { showDate, startsAt };
}

async function seed() {
  const configurationProblems = validateEnvironment();
  if (configurationProblems.length) {
    throw new Error(`${configurationProblems.join(" ")}\nEdit: ${envFilePath}`);
  }

  console.log(`[SeatSync Seed] Using backend/.env; MongoDB host: ${getMongoHost()}`);
  await mongoose.connect(process.env.MONGO_URI.trim(), { serverSelectionTimeoutMS: 12000 });

  // Demo seed: this clears screenings, seats and bookings but keeps user accounts.
  await Booking.deleteMany({});
  await Seat.deleteMany({});
  await Event.deleteMany({});
  await Movie.deleteMany({});
  await Theatre.deleteMany({});

  const movies = await Movie.insertMany(sampleMovies);
  const theatres = await Theatre.insertMany(sampleTheatres);
  const eventDocuments = [];

  for (const movie of movies) {
    for (const theatre of theatres) {
      for (const showTime of showTimes) {
        const { showDate, startsAt } = makeShowDateAndTime(showTime);
        eventDocuments.push({
          movieId: movie._id,
          theatreId: theatre._id,
          screenName: "Screen 1",
          showDate,
          showTime,
          startsAt,
          totalSeats: rows.length * seatsPerRow
        });
      }
    }
  }

  const screenings = await Event.insertMany(eventDocuments);
  const seatDocuments = [];

  for (const screening of screenings) {
    for (const row of rows) {
      for (let number = 1; number <= seatsPerRow; number += 1) {
        let category = "Silver";
        if (row === "C" || row === "D") category = "Gold";
        if (row === "E" || row === "F") category = "Platinum";
        seatDocuments.push({
          eventId: screening._id,
          seatNumber: `${row}${number}`,
          row,
          number,
          category,
          price: holdPrices[category],
          status: "available"
        });
      }
    }
  }

  await Seat.insertMany(seatDocuments);
  console.log(`\nSeed complete: ${movies.length} movies, ${theatres.length} theatres, ${screenings.length} shows and ${seatDocuments.length} seats created.`);
  console.log("Show date:", screenings[0].showDate.toDateString());
  console.log("Registered user accounts were preserved.");
  await mongoose.disconnect();
}

seed().catch(async (error) => {
  console.error("\n[SeatSync Seed] Seeding failed:", error.message);
  if (error.code === "ENOTFOUND" || /querySrv ENOTFOUND|ENOTFOUND/.test(error.message)) {
    console.error("The MongoDB hostname could not be resolved. Copy the full hostname from Atlas → Database → Connect → Drivers; do not use the cluster display name.");
  } else if (/Authentication failed|bad auth/i.test(error.message)) {
    console.error("MongoDB rejected the database username/password. Reset the Database Access password and update backend/.env.");
  }
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
