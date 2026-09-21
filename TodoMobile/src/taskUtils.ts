import type {Task} from './api';

export type Filter = 'all' | 'today' | 'upcoming' | 'done';
export type Sort = 'smart' | 'deadline' | 'priority';

const priorityScore = {high: 3, medium: 2, low: 1};
const dayKey = (date: Date) => `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;

// Smart order gives near deadlines more weight while still lifting high priority work.
export function smartScore(task: Task, now = Date.now()) {
  const hoursLeft = (new Date(task.deadline).getTime() - now) / 3_600_000;
  const urgency = hoursLeft < 0 ? 100 : hoursLeft < 24 ? 70 : hoursLeft < 72 ? 40 : 0;
  return urgency + priorityScore[task.priority] * 18 - Math.max(hoursLeft, 0) / 100;
}

export function visibleTasks(tasks: Task[], filter: Filter, sort: Sort, now = new Date()) {
  const today = dayKey(now);
  const filtered = tasks.filter(task => {
    if (filter === 'done') return task.completed;
    if (task.completed) return filter === 'all';
    if (filter === 'today') return dayKey(new Date(task.scheduledAt)) === today || dayKey(new Date(task.deadline)) === today;
    if (filter === 'upcoming') return new Date(task.scheduledAt).getTime() > now.getTime();
    return true;
  });
  return filtered.sort((a, b) => {
    if (a.completed !== b.completed) return Number(a.completed) - Number(b.completed);
    if (sort === 'priority') return priorityScore[b.priority] - priorityScore[a.priority] || +new Date(a.deadline) - +new Date(b.deadline);
    if (sort === 'deadline') return +new Date(a.deadline) - +new Date(b.deadline);
    return smartScore(b, now.getTime()) - smartScore(a, now.getTime());
  });
}
