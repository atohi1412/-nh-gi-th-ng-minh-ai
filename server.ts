import express from "express";
import { createServer as createViteServer } from "vite";
import Database from "better-sqlite3";
import path from "path";

const db = new Database("learning.db");

// Initialize database
db.exec(`
  CREATE TABLE IF NOT EXISTS lessons (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    subject TEXT,
    title TEXT,
    date_learned TEXT,
    difficulty INTEGER,
    next_review TEXT,
    repetition_count INTEGER DEFAULT 0,
    interval INTEGER DEFAULT 1,
    ease_factor REAL DEFAULT 2.5
  )
`);

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json());

  // API Routes
  app.get("/api/lessons", (req, res) => {
    const lessons = db.prepare("SELECT * FROM lessons ORDER BY next_review ASC").all();
    res.json(lessons);
  });

  app.post("/api/lessons", (req, res) => {
    const { subject, title, date_learned, difficulty } = req.body;
    
    // Check if the user has already learned 3 lessons on this date
    const count = db.prepare("SELECT COUNT(*) as count FROM lessons WHERE date_learned = ?").get(date_learned) as { count: number };
    if (count.count >= 3) {
      return res.status(400).json({ 
        code: "LIMIT_REACHED",
        error: "Bạn không nên học quá 3 bài 1 ngày để đảm bảo hiệu quả ghi nhớ." 
      });
    }

    // Adjust initial interval and ease factor based on difficulty
    // Difficulty 1 (Very Easy) -> 5 days, Difficulty 5 (Very Hard) -> 1 day
    const initialIntervals: Record<number, number> = {
      1: 5,
      2: 3,
      3: 2,
      4: 1,
      5: 1
    };

    const initialEaseFactors: Record<number, number> = {
      1: 3.0,
      2: 2.7,
      3: 2.5,
      4: 2.2,
      5: 1.8
    };

    const interval = initialIntervals[difficulty] || 2;
    const easeFactor = initialEaseFactors[difficulty] || 2.5;

    const nextReview = new Date(date_learned);
    nextReview.setDate(nextReview.getDate() + interval);

    const info = db.prepare(`
      INSERT INTO lessons (subject, title, date_learned, difficulty, next_review, interval, ease_factor)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(subject, title, date_learned, difficulty, nextReview.toISOString(), interval, easeFactor);

    res.json({ id: info.lastInsertRowid });
  });

  app.post("/api/lessons/:id/review", (req, res) => {
    const { id } = req.params;
    const { quality } = req.body; // 0-5 scale of how well they remembered
    
    const lesson = db.prepare("SELECT * FROM lessons WHERE id = ?").get(id) as any;
    if (!lesson) return res.status(404).send("Không tìm thấy bài học");

    // SM-2 Algorithm Logic for Spaced Repetition Algorithm
    let { repetition_count, interval, ease_factor } = lesson;

    if (quality >= 3) {
      if (repetition_count === 0) {
        interval = 1;
      } else if (repetition_count === 1) {
        interval = 6;
      } else {
        interval = Math.round(interval * ease_factor);
      }
      repetition_count++;
    } else {
      repetition_count = 0;
      interval = 1;
    }

    ease_factor = ease_factor + (0.1 - (5 - quality) * (0.08 + (5 - quality) * 0.02));
    if (ease_factor < 1.3) ease_factor = 1.3;

    const nextReviewDate = new Date();
    nextReviewDate.setDate(nextReviewDate.getDate() + interval);

    db.prepare(`
      UPDATE lessons 
      SET repetition_count = ?, interval = ?, ease_factor = ?, next_review = ?
      WHERE id = ?
    `).run(repetition_count, interval, ease_factor, nextReviewDate.toISOString(), id);

    res.json({ success: true, nextReview: nextReviewDate.toISOString() });
  });

  app.delete("/api/lessons/:id", (req, res) => {
    const { id } = req.params;
    db.prepare("DELETE FROM lessons WHERE id = ?").run(id);
    res.json({ success: true });
  });

  app.post("/api/lessons/:id/relearn", (req, res) => {
    const { id } = req.params;
    
    let targetDate = new Date();
    targetDate.setHours(0, 0, 0, 0);
    
    let found = false;
    let attempts = 0;
    while (!found && attempts < 365) {
      attempts++;
      targetDate.setDate(targetDate.getDate() + 1);
      const dateStr = targetDate.toISOString().split('T')[0];
      
      // Check how many lessons are scheduled for review on this date
      const count = db.prepare("SELECT COUNT(*) as count FROM lessons WHERE date(next_review) = date(?)").get(targetDate.toISOString()) as { count: number };
      
      if (count.count < 3) {
        found = true;
      }
    }

    db.prepare(`
      UPDATE lessons 
      SET repetition_count = 0, interval = 1, next_review = ?
      WHERE id = ?
    `).run(targetDate.toISOString(), id);

    res.json({ success: true, nextReview: targetDate.toISOString() });
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(path.join(__dirname, "dist")));
    app.get("*", (req, res) => {
      res.sendFile(path.join(__dirname, "dist", "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
