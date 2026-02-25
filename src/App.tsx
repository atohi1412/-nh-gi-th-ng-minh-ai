/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BookOpen, 
  Calendar, 
  Plus, 
  CheckCircle2, 
  Clock, 
  BarChart3, 
  BrainCircuit,
  ChevronRight,
  AlertCircle,
  TrendingUp,
  Trash2,
  ListTodo,
  Circle
} from 'lucide-react';
import { 
  LineChart, 
  Line, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer,
  AreaChart,
  Area
} from 'recharts';
import { format, isAfter, isBefore, startOfDay, addDays, parseISO } from 'date-fns';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

import { storage, Lesson } from './lib/storage';

export default function App() {
  const [lessons, setLessons] = useState<Lesson[]>([]);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showLimitModal, setShowLimitModal] = useState(false);
  const [relearnLessonId, setRelearnLessonId] = useState<number | null>(null);
  const [lessonIdToDelete, setLessonIdToDelete] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);
  const [newLesson, setNewLesson] = useState({
    subject: '',
    title: '',
    date_learned: format(new Date(), 'yyyy-MM-dd'),
    difficulty: 3
  });

  useEffect(() => {
    fetchLessons();
  }, []);

  const fetchLessons = () => {
    setLoading(true);
    try {
      const data = storage.getLessons();
      setLessons(data);
    } catch (err) {
      console.error('Không thể tải danh sách bài học', err);
    } finally {
      setLoading(false);
    }
  };

  const handleAddLesson = (e?: React.FormEvent, lessonData = newLesson) => {
    if (e) e.preventDefault();
    const result = storage.addLesson(lessonData);
    
    if (result.success) {
      setShowAddModal(false);
      setShowLimitModal(false);
      setNewLesson({ subject: '', title: '', date_learned: format(new Date(), 'yyyy-MM-dd'), difficulty: 3 });
      fetchLessons();
    } else if (result.code === 'LIMIT_REACHED') {
      setShowLimitModal(true);
    } else {
      alert(result.error || 'Không thể thêm bài học');
    }
  };

  const handleMoveToNextDay = () => {
    const currentDate = parseISO(newLesson.date_learned);
    const nextDate = addDays(currentDate, 1);
    const updatedLesson = { ...newLesson, date_learned: format(nextDate, 'yyyy-MM-dd') };
    setNewLesson(updatedLesson);
    handleAddLesson(undefined, updatedLesson);
  };

  const handleRelearnYes = () => {
    if (relearnLessonId === null) return;
    storage.relearnLesson(relearnLessonId);
    fetchLessons();
    setRelearnLessonId(null);
  };

  const handleRelearnNo = () => {
    if (relearnLessonId === null) return;
    const id = relearnLessonId;
    setRelearnLessonId(null);
    handleDelete(id);
  };

  const handleReview = (id: number, quality: number) => {
    if (quality <= 2) {
      setRelearnLessonId(id);
      return;
    }
    storage.reviewLesson(id, quality);
    fetchLessons();
  };

  const handleDelete = (id: number) => {
    setLessonIdToDelete(id);
  };

  const confirmDelete = () => {
    if (lessonIdToDelete === null) return;
    storage.deleteLesson(lessonIdToDelete);
    fetchLessons();
    setLessonIdToDelete(null);
  };

  // Define difficulty-based configurations
  const difficultyConfig: Record<number, { color: string, label: string, decay: number }> = {
    1: { color: '#10b981', label: 'Rất dễ', decay: 0.05 },
    2: { color: '#06b6d4', label: 'Dễ', decay: 0.1 },
    3: { color: '#6366f1', label: 'Bình thường', decay: 0.2 },
    4: { color: '#f59e0b', label: 'Khó', decay: 0.4 },
    5: { color: '#f43f5e', label: 'Rất khó', decay: 0.8 },
  };

  const today = startOfDay(new Date());
  const todayStr = format(today, 'yyyy-MM-dd');
  
  const todayTasks = lessons.filter(l => {
    const reviewDate = parseISO(l.next_review);
    return format(reviewDate, 'yyyy-MM-dd') === todayStr;
  });

  const dueLessons = lessons.filter(l => isBefore(parseISO(l.next_review), addDays(today, 1)));
  const upcomingLessons = lessons.filter(l => isAfter(parseISO(l.next_review), today));

  // Chart data 1: Review Forecast stacked by difficulty
  const forecastData = Array.from({ length: 7 }).map((_, i) => {
    const date = addDays(today, i);
    const dateStr = format(date, 'yyyy-MM-dd');
    const dayData: any = { name: format(date, 'dd/MM') };
    
    [1, 2, 3, 4, 5].forEach(diff => {
      dayData[`diff${diff}`] = lessons.filter(l => {
        const reviewDate = parseISO(l.next_review);
        return format(reviewDate, 'yyyy-MM-dd') === dateStr && l.difficulty === diff;
      }).length;
    });
    
    return dayData;
  });

  // Chart data 2: Dynamic Forgetting Curves for each lesson (Retention % over 100 days)
  const retentionData = Array.from({ length: 101 }).map((_, t) => {
    const point: any = { time: t };
    lessons.forEach(lesson => {
      const k = difficultyConfig[lesson.difficulty]?.decay || 0.2;
      point[`lesson_${lesson.id}`] = Math.round(100 * Math.exp(-k * t));
    });
    return point;
  });

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 font-sans selection:bg-indigo-100 selection:text-indigo-900">
      {/* Navigation */}
      <nav className="sticky top-0 z-40 w-full bg-white/80 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between h-16 items-center">
            <div className="flex items-center gap-2">
              <div className="bg-indigo-600 p-2 rounded-xl">
                <BrainCircuit className="w-6 h-6 text-white" />
              </div>
              <span className="text-xl font-bold tracking-tight text-slate-900">SmartReview AI</span>
            </div>
            <button 
              onClick={() => setShowAddModal(true)}
              className="inline-flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white px-4 py-2 rounded-xl font-medium transition-all shadow-sm hover:shadow-md active:scale-95"
            >
              <Plus className="w-4 h-4" />
              Bài học mới
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          
          {/* Left Column: Stats & Due Reviews */}
          <div className="lg:col-span-8 space-y-8">
            
            {/* Scientific Foundation Header */}
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <div className="flex items-center gap-3 mb-4">
                <TrendingUp className="w-5 h-5 text-emerald-500" />
                <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-500">Tối ưu hóa hiệu quả học tập</h2>
              </div>
              <h1 className="text-3xl font-bold text-slate-900 mb-2">Dựa trên Đường cong quên lãng Ebbinghaus</h1>
              <p className="text-slate-600 leading-relaxed">
                Hệ thống sử dụng <span className="font-semibold text-indigo-600">Thuật toán lặp lại ngắt quãng</span> để điều chỉnh độ cong của lộ trình học dựa trên độ khó. 
                Mỗi mức độ khó có một tốc độ suy giảm trí nhớ riêng biệt, ảnh hưởng trực tiếp đến <span className="font-semibold text-indigo-600">thời gian cần ôn lại lần đầu</span> và các lần tiếp theo.
              </p>
            </section>

            {/* Today's Tasks */}
            <section className="bg-indigo-50 p-6 rounded-2xl border border-indigo-100 shadow-sm">
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold flex items-center gap-2 text-indigo-900">
                  <ListTodo className="w-5 h-5 text-indigo-600" />
                  Nhiệm vụ hôm nay
                  <span className="ml-2 px-2 py-0.5 bg-indigo-200 text-indigo-800 text-xs rounded-full">
                    {todayTasks.length}
                  </span>
                </h2>
              </div>

              {todayTasks.length > 0 ? (
                <div className="space-y-3">
                  {todayTasks.map((lesson) => (
                    <motion.div 
                      layout
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      key={`task-${lesson.id}`}
                      className="bg-white p-4 rounded-xl border border-indigo-100 flex items-center justify-between group"
                    >
                      <div className="flex items-center gap-3">
                        <button 
                          onClick={() => handleDelete(lesson.id)}
                          className="text-slate-300 hover:text-indigo-600 transition-colors"
                        >
                          <Circle className="w-6 h-6" />
                        </button>
                        <div>
                          <p className="font-bold text-slate-900">{lesson.title}</p>
                          <p className="text-xs text-slate-500">{lesson.subject}</p>
                        </div>
                      </div>
                      <div 
                        className="w-2 h-2 rounded-full" 
                        style={{ backgroundColor: difficultyConfig[lesson.difficulty]?.color }}
                      />
                    </motion.div>
                  ))}
                </div>
              ) : (
                <p className="text-center text-indigo-400 py-4 italic text-sm">Không có nhiệm vụ nào cho hôm nay.</p>
              )}
            </section>

            {/* Retention Curve Visualization */}
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold mb-6 flex items-center gap-2">
                <BrainCircuit className="w-5 h-5 text-indigo-600" />
                Đường cong quên lãng của các bài học hiện tại
              </h2>
              <div className="h-80 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={retentionData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis 
                      dataKey="time" 
                      axisLine={false} 
                      tickLine={false} 
                      tick={{ fontSize: 10, fill: '#64748B' }} 
                      label={{ value: 'Ngày', position: 'insideBottomRight', offset: -5, fontSize: 10 }}
                    />
                    <YAxis axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748B' }} unit="%" />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      labelFormatter={(label) => `Ngày thứ ${label}`}
                    />
                    {lessons.map(lesson => (
                      <Line 
                        key={lesson.id}
                        type="monotone" 
                        dataKey={`lesson_${lesson.id}`} 
                        name={lesson.title}
                        stroke={difficultyConfig[lesson.difficulty]?.color || '#6366f1'} 
                        strokeWidth={2}
                        dot={false}
                        activeDot={{ r: 4 }}
                        isAnimationActive={false}
                      />
                    ))}
                  </LineChart>
                </ResponsiveContainer>
              </div>
              <div className="flex flex-wrap justify-center gap-4 mt-4">
                {lessons.length > 0 ? (
                  lessons.map(lesson => (
                    <div key={lesson.id} className="flex items-center gap-1.5">
                      <div className="w-3 h-3 rounded-full" style={{ backgroundColor: difficultyConfig[lesson.difficulty]?.color }} />
                      <span className="text-xs font-medium text-slate-600">{lesson.title}</span>
                    </div>
                  ))
                ) : (
                  <p className="text-xs text-slate-400 italic">Thêm bài học để xem đường cong trí nhớ</p>
                )}
              </div>
            </section>

            {/* Due Reviews */}
            <section>
              <div className="flex items-center justify-between mb-6">
                <h2 className="text-xl font-bold flex items-center gap-2">
                  <Clock className="w-5 h-5 text-indigo-600" />
                  Cần ôn tập ngay
                  <span className="ml-2 px-2 py-0.5 bg-indigo-100 text-indigo-700 text-xs rounded-full">
                    {dueLessons.length}
                  </span>
                </h2>
              </div>

              {dueLessons.length > 0 ? (
                <div className="grid gap-4">
                  {dueLessons.map((lesson) => (
                    <motion.div 
                      layout
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      key={lesson.id}
                      className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow group"
                      style={{ borderLeft: `4px solid ${difficultyConfig[lesson.difficulty]?.color || '#cbd5e1'}` }}
                    >
                      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span 
                              className="text-xs font-bold uppercase tracking-widest px-2 py-0.5 rounded text-white"
                              style={{ backgroundColor: difficultyConfig[lesson.difficulty]?.color }}
                            >
                              {lesson.subject}
                            </span>
                            <span className="text-xs text-slate-400">
                              Lần ôn thứ {lesson.repetition_count}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold text-slate-900">{lesson.title}</h3>
                        </div>
                        <div className="flex items-center gap-4">
                          <button 
                            onClick={() => handleDelete(lesson.id)}
                            className="p-2 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title="Xoá bài học"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <div className="flex items-center gap-2">
                            <span className="text-sm text-slate-500 mr-2">Bạn nhớ bài đến mức nào?</span>
                          <div className="flex gap-1">
                            {[1, 2, 3, 4, 5].map((q) => (
                              <button
                                key={q}
                                onClick={() => handleReview(lesson.id, q)}
                                className={cn(
                                  "w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold transition-all",
                                  q <= 2 ? "bg-rose-50 text-rose-600 hover:bg-rose-100" :
                                  q === 3 ? "bg-amber-50 text-amber-600 hover:bg-amber-100" :
                                  "bg-emerald-50 text-emerald-600 hover:bg-emerald-100"
                                )}
                              >
                                {q}
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                  ))}
                </div>
              ) : (
                <div className="bg-slate-50 border-2 border-dashed border-slate-200 rounded-2xl p-12 text-center">
                  <div className="bg-white w-12 h-12 rounded-full flex items-center justify-center mx-auto mb-4 shadow-sm">
                    <CheckCircle2 className="w-6 h-6 text-emerald-500" />
                  </div>
                  <h3 className="text-lg font-semibold text-slate-900">Tuyệt vời!</h3>
                  <p className="text-slate-500">Hiện tại không có bài nào cần ôn tập. Bạn đang duy trì đường cong trí nhớ rất tốt.</p>
                </div>
              )}
            </section>
          </div>

          {/* Right Column: Progress & Upcoming */}
          <div className="lg:col-span-4 space-y-8">
            
            {/* Progress Chart */}
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold mb-6 flex items-center gap-2">
                <BarChart3 className="w-5 h-5 text-indigo-600" />
                Dự báo ôn tập (Phân loại Độ khó)
              </h2>
              <div className="h-48 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={forecastData}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fontSize: 10, fill: '#64748B' }} />
                    <YAxis hide />
                    <Tooltip 
                      contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                      labelFormatter={(label) => `Ngày ${label}`}
                    />
                    {[1, 2, 3, 4, 5].map(diff => (
                      <Area 
                        key={diff}
                        type="monotone" 
                        dataKey={`diff${diff}`} 
                        stackId="1"
                        name={difficultyConfig[diff].label}
                        stroke={difficultyConfig[diff].color} 
                        fill={difficultyConfig[diff].color}
                        fillOpacity={0.6}
                      />
                    ))}
                  </AreaChart>
                </ResponsiveContainer>
              </div>
              <p className="text-xs text-slate-400 mt-4 text-center italic">
                Số lượng bài ôn tập phân bổ theo độ khó
              </p>
            </section>

            {/* Upcoming List */}
            <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <Calendar className="w-5 h-5 text-indigo-600" />
                Sắp tới
              </h2>
              <div className="space-y-4">
                {upcomingLessons.slice(0, 5).map(lesson => (
                  <div key={lesson.id} className="flex items-center justify-between group cursor-default">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 truncate">{lesson.title}</p>
                      <p className="text-xs text-slate-500">{format(parseISO(lesson.next_review), 'dd/MM/yyyy')}</p>
                    </div>
                    <div className="flex items-center gap-3 flex-shrink-0 ml-4">
                      <button 
                        onClick={() => handleDelete(lesson.id)}
                        className="p-1.5 text-slate-300 hover:text-rose-500 transition-colors"
                        title="Xoá"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                      <div 
                        className="h-2 w-2 rounded-full group-hover:scale-150 transition-transform" 
                        style={{ backgroundColor: difficultyConfig[lesson.difficulty]?.color }}
                      />
                    </div>
                  </div>
                ))}
                {upcomingLessons.length === 0 && (
                  <p className="text-sm text-slate-400 text-center py-4">Chưa có lịch ôn tập tương lai.</p>
                )}
              </div>
            </section>
          </div>
        </div>
      </main>

      {/* Add Lesson Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowAddModal(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-lg bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8">
                <div className="flex justify-between items-center mb-6">
                  <h2 className="text-2xl font-bold text-slate-900">Thêm bài học mới</h2>
                  <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                    <Plus className="w-6 h-6 rotate-45" />
                  </button>
                </div>
                
                <form onSubmit={handleAddLesson} className="space-y-5">
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Môn học</label>
                    <input 
                      required
                      type="text" 
                      placeholder="VD: Toán học, Sinh học..."
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                      value={newLesson.subject}
                      onChange={e => setNewLesson({...newLesson, subject: e.target.value})}
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1.5">Tên bài học</label>
                    <input 
                      required
                      type="text" 
                      placeholder="VD: Đạo hàm, Cấu trúc tế bào..."
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                      value={newLesson.title}
                      onChange={e => setNewLesson({...newLesson, title: e.target.value})}
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Ngày học</label>
                      <input 
                        required
                        type="date" 
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                        value={newLesson.date_learned}
                        onChange={e => setNewLesson({...newLesson, date_learned: e.target.value})}
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1.5">Độ khó ban đầu (1-5)</label>
                      <select 
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 outline-none transition-all"
                        value={newLesson.difficulty}
                        onChange={e => setNewLesson({...newLesson, difficulty: parseInt(e.target.value)})}
                      >
                        <option value={1}>1 - Rất dễ</option>
                        <option value={2}>2 - Dễ</option>
                        <option value={3}>3 - Bình thường</option>
                        <option value={4}>4 - Khó</option>
                        <option value={5}>5 - Rất khó</option>
                      </select>
                    </div>
                  </div>
                  
                  <div className="pt-4">
                    <button 
                      type="submit"
                      className="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-4 rounded-xl font-bold text-lg shadow-lg shadow-indigo-200 transition-all active:scale-[0.98]"
                    >
                      Bắt đầu lộ trình học
                    </button>
                    <p className="text-center text-xs text-slate-400 mt-4 flex items-center justify-center gap-1">
                      <AlertCircle className="w-3 h-3" />
                      Thuật toán sẽ lên lịch ôn tập đầu tiên vào ngày mai.
                    </p>
                  </div>
                </form>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Daily Limit Modal */}
      <AnimatePresence>
        {showLimitModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowLimitModal(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8">
                <div className="flex items-center gap-4 mb-6 text-amber-600">
                  <div className="bg-amber-50 p-3 rounded-2xl">
                    <AlertCircle className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-bold">Giới hạn học tập</h2>
                </div>
                
                <p className="text-slate-600 mb-8 leading-relaxed">
                  Bạn không nên học quá 3 bài 1 ngày để đảm bảo hiệu quả ghi nhớ. Tuy nhiên, để đảm bảo nội dung học tập, bạn có muốn để bài học này vào ngày hôm sau không?
                </p>
                
                <div className="flex justify-end gap-3">
                  <button 
                    onClick={() => setShowLimitModal(false)}
                    className="px-6 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    Huỷ
                  </button>
                  <button 
                    onClick={handleMoveToNextDay}
                    className="px-6 py-2.5 rounded-xl font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-200 transition-all active:scale-[0.98]"
                  >
                    Có
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Relearn Confirmation Modal */}
      <AnimatePresence>
        {relearnLessonId !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setRelearnLessonId(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8">
                <div className="flex items-center gap-4 mb-6 text-indigo-600">
                  <div className="bg-indigo-50 p-3 rounded-2xl">
                    <BrainCircuit className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-bold">Học lại bài học?</h2>
                </div>
                
                <p className="text-slate-600 mb-8 leading-relaxed">
                  Bạn có muốn học lại bài học này không? 
                  Chọn "Có" để chuyển bài học đến ngày gần nhất còn trống lịch, hoặc "Không" để xoá bài học này.
                </p>
                
                <div className="flex justify-end gap-3">
                  <button 
                    onClick={handleRelearnNo}
                    className="px-6 py-2.5 rounded-xl font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
                  >
                    Không (Xoá)
                  </button>
                  <button 
                    onClick={handleRelearnYes}
                    className="px-6 py-2.5 rounded-xl font-semibold bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-200 transition-all active:scale-[0.98]"
                  >
                    Có (Học lại)
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {lessonIdToDelete !== null && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setLessonIdToDelete(null)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            <motion.div 
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-8">
                <div className="flex items-center gap-4 mb-6 text-rose-600">
                  <div className="bg-rose-50 p-3 rounded-2xl">
                    <Trash2 className="w-6 h-6" />
                  </div>
                  <h2 className="text-xl font-bold">Xác nhận xoá</h2>
                </div>
                
                <p className="text-slate-600 mb-8">
                  Bạn có chắc muốn xoá bài học này? Hành động này không thể hoàn tác và sẽ xoá bỏ toàn bộ dữ liệu ôn tập liên quan.
                </p>
                
                <div className="flex justify-end gap-3">
                  <button 
                    onClick={() => setLessonIdToDelete(null)}
                    className="px-6 py-2.5 rounded-xl font-semibold text-slate-600 hover:bg-slate-50 transition-colors"
                  >
                    Huỷ
                  </button>
                  <button 
                    onClick={confirmDelete}
                    className="px-6 py-2.5 rounded-xl font-semibold bg-rose-600 hover:bg-rose-700 text-white shadow-lg shadow-rose-200 transition-all active:scale-[0.98]"
                  >
                    Xoá
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
