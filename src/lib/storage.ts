import { format, parseISO, addDays, startOfDay, isBefore, isAfter } from 'date-fns';

export interface Lesson {
  id: number;
  subject: string;
  title: string;
  date_learned: string;
  difficulty: number;
  next_review: string;
  repetition_count: number;
  interval: number;
  ease_factor: number;
}

const STORAGE_KEY = 'smart_review_lessons';

export const storage = {
  getLessons: (): Lesson[] => {
    const data = localStorage.getItem(STORAGE_KEY);
    return data ? JSON.parse(data) : [];
  },

  saveLessons: (lessons: Lesson[]) => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lessons));
  },

  addLesson: (lesson: Omit<Lesson, 'id' | 'repetition_count' | 'interval' | 'ease_factor' | 'next_review'>): { success: boolean; error?: string; code?: string } => {
    const lessons = storage.getLessons();
    
    // Check daily limit (max 3)
    const count = lessons.filter(l => l.date_learned === lesson.date_learned).length;
    if (count >= 3) {
      return { 
        success: false, 
        code: 'LIMIT_REACHED',
        error: 'Bạn không nên học quá 3 bài 1 ngày để đảm bảo hiệu quả ghi nhớ.' 
      };
    }

    const initialIntervals: Record<number, number> = { 1: 5, 2: 3, 3: 2, 4: 1, 5: 1 };
    const initialEaseFactors: Record<number, number> = { 1: 3.0, 2: 2.7, 3: 2.5, 4: 2.2, 5: 1.8 };

    const interval = initialIntervals[lesson.difficulty] || 2;
    const easeFactor = initialEaseFactors[lesson.difficulty] || 2.5;
    const nextReview = addDays(parseISO(lesson.date_learned), interval);

    const newLesson: Lesson = {
      ...lesson,
      id: Date.now(),
      repetition_count: 0,
      interval,
      ease_factor: easeFactor,
      next_review: nextReview.toISOString()
    };

    storage.saveLessons([...lessons, newLesson]);
    return { success: true };
  },

  reviewLesson: (id: number, quality: number) => {
    const lessons = storage.getLessons();
    const index = lessons.findIndex(l => l.id === id);
    if (index === -1) return;

    let { repetition_count, interval, ease_factor } = lessons[index];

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

    const nextReviewDate = addDays(new Date(), interval);

    lessons[index] = {
      ...lessons[index],
      repetition_count,
      interval,
      ease_factor,
      next_review: nextReviewDate.toISOString()
    };

    storage.saveLessons(lessons);
  },

  relearnLesson: (id: number) => {
    const lessons = storage.getLessons();
    const index = lessons.findIndex(l => l.id === id);
    if (index === -1) return;

    let targetDate = startOfDay(new Date());
    let found = false;
    let attempts = 0;

    while (!found && attempts < 365) {
      attempts++;
      targetDate = addDays(targetDate, 1);
      const dateStr = format(targetDate, 'yyyy-MM-dd');
      
      const count = lessons.filter(l => {
        const reviewDate = parseISO(l.next_review);
        return format(reviewDate, 'yyyy-MM-dd') === dateStr;
      }).length;
      
      if (count < 3) found = true;
    }

    lessons[index] = {
      ...lessons[index],
      repetition_count: 0,
      interval: 1,
      next_review: targetDate.toISOString()
    };

    storage.saveLessons(lessons);
  },

  deleteLesson: (id: number) => {
    const lessons = storage.getLessons();
    storage.saveLessons(lessons.filter(l => l.id !== id));
  }
};
